import { supabase } from '../lib/supabase';

export interface AttendanceRecord {
    studentId: string;
    status: 'present' | 'absent';
}

export interface MarkAttendanceParams {
    schoolId: string;
    classId: string;
    date: string;
    records: AttendanceRecord[];
}

export type AttendanceIneligibilityReason =
    | 'CLASS_NOT_FOUND'
    | 'NO_ACTIVE_STUDENTS'
    | 'ATTENDANCE_ALREADY_MARKED'
    | 'INVALID_DATE';

export interface AttendanceEligibilityResponse {
    eligible: boolean;
    reason?: AttendanceIneligibilityReason;
    resolvedResponsibility?: string; // Rule 5 output
}

export const checkAttendanceEligibility = async (
    schoolId: string,
    classId: string,
    date: string
): Promise<AttendanceEligibilityResponse> => {
    // Rule 1: Class Existence
    // Must belong to the given school
    const { data: classData, error: classError } = await supabase
        .from('classes')
        .select('id')
        .eq('id', classId)
        .eq('school_id', schoolId)
        .single();

    if (classError || !classData) {
        return { eligible: false, reason: 'CLASS_NOT_FOUND' };
    }

    // Rule 2: Active Students Exist
    // Class must have at least one active student
    const { count: studentCount, error: studentError } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('class_id', classId)
        .eq('school_id', schoolId)
        .eq('is_active', true);

    if (studentError) {
        console.error('Error checking students:', studentError);
        return { eligible: false, reason: 'NO_ACTIVE_STUDENTS' }; // Fail safe
    }

    if (studentCount === null || studentCount === 0) {
        return { eligible: false, reason: 'NO_ACTIVE_STUDENTS' };
    }

    // Rule 3: Attendance Not Already Marked
    // No attendance records may exist for same school, class, and date
    const { data: existing, error: existingError } = await supabase
        .from('attendance')
        .select('id')
        .eq('school_id', schoolId)
        .eq('class_id', classId)
        .eq('date', date)
        .limit(1)
        .maybeSingle();

    if (existingError) {
        console.error('Error checking existing attendance:', existingError);
        return { eligible: false, reason: 'ATTENDANCE_ALREADY_MARKED' }; // Fail safe
    }

    if (existing) {
        return { eligible: false, reason: 'ATTENDANCE_ALREADY_MARKED' };
    }

    // Rule 4: Date Validity
    // Attendance date must not be in the future.
    // Past dates allowed only if attendance does not already exist (covered by Rule 3).
    const today = new Date().toISOString().split('T')[0];
    if (date > today) {
        return { eligible: false, reason: 'INVALID_DATE' };
    }

    // Rule 5: Responsibility Resolution (Non-blocking)
    // Resolve effective responsibility: Primary class teacher if assigned, else fallback to Admin.
    // This rule must NEVER block eligibility.
    let resolvedResponsibility = 'Admin';
    try {
        const { data: assignment } = await supabase
            .from('class_teachers')
            .select('teachers(name)')
            .eq('class_id', classId)
            .eq('school_id', schoolId)
            .maybeSingle();

        if (assignment?.teachers) {
            const t = assignment.teachers as any;
            // Handle array or object return style from Supabase joins
            const teacherName = Array.isArray(t) ? t[0]?.name : t?.name;
            if (teacherName) {
                resolvedResponsibility = teacherName;
            }
        }
    } catch (err) {
        console.warn('Responsibility resolution failed gracefully:', err);
        // Fallback to Admin (default)
    }

    return { eligible: true, resolvedResponsibility };
};

export const markAttendance = async ({ schoolId, classId, date, records }: MarkAttendanceParams): Promise<void> => {
    // 1. Enforce Eligibility (Ticket 5.2)
    const eligibility = await checkAttendanceEligibility(schoolId, classId, date);

    if (!eligibility.eligible) {
        // Throw specific error codes for frontend to handle
        if (eligibility.reason === 'INVALID_DATE') throw new Error('INVALID_DATE');
        if (eligibility.reason === 'NO_ACTIVE_STUDENTS') throw new Error('NO_ACTIVE_STUDENTS');
        if (eligibility.reason === 'ATTENDANCE_ALREADY_MARKED') throw new Error('ATTENDANCE_ALREADY_MARKED');
        // For other reasons, throw general error or mapping
        throw new Error(eligibility.reason || 'NOT_ELIGIBLE');
    }

    // 2. Prepare rows for atomic insert
    const rows = records.map(record => ({
        school_id: schoolId,
        class_id: classId,
        student_id: record.studentId,
        date: date,
        status: record.status
    }));

    // 3. Atomic Batch Insert
    const { error: insertError } = await supabase
        .from('attendance')
        .insert(rows);

    if (insertError) {
        if (insertError.code === '23505') {
            throw new Error('ATTENDANCE_ALREADY_MARKED');
        }
        throw new Error(`Failed to save attendance: ${insertError.message}`);
    }
};

export const getAttendance = async (schoolId: string, classId: string, date: string): Promise<{ exists: boolean; records: Record<string, 'present' | 'absent'>; summary?: { total: number; present: number; absent: number } }> => {
    const { data, error } = await supabase
        .from('attendance')
        .select('student_id, status')
        .eq('school_id', schoolId)
        .eq('class_id', classId)
        .eq('date', date);

    if (error) {
        throw new Error(`Failed to fetch attendance: ${error.message}`);
    }

    if (!data || data.length === 0) {
        return { exists: false, records: {} };
    }

    const records: Record<string, 'present' | 'absent'> = {};
    let presentCount = 0;
    let absentCount = 0;

    data.forEach(row => {
        records[row.student_id] = row.status as 'present' | 'absent';
        if (row.status === 'present') presentCount++;
        else absentCount++;
    });

    return {
        exists: true,
        records,
        summary: {
            total: data.length,
            present: presentCount,
            absent: absentCount
        }
    };
};

export const getAttendanceOverview = async (schoolId: string, date: string): Promise<{ id: string; name: string; isMarked: boolean }[]> => {
    // 1. Fetch all classes for the school
    const { data: classes, error: classesError } = await supabase
        .from('classes')
        .select('id, name')
        .eq('school_id', schoolId)
        .order('name');

    if (classesError) {
        throw new Error(`Failed to fetch classes: ${classesError.message}`);
    }

    if (!classes || classes.length === 0) {
        return [];
    }

    // 2. Check for existence of attendance records for each class on this date
    // We'll use a single query to get all class_ids that have attendance on this date
    const { data: attendanceRecords, error: attendanceError } = await supabase
        .from('attendance')
        .select('class_id')
        .eq('school_id', schoolId)
        .eq('date', date);

    if (attendanceError) {
        throw new Error(`Failed to check attendance status: ${attendanceError.message}`);
    }

    // Create a Set of class_ids that have attendance
    const markedClassIds = new Set((attendanceRecords || []).map(r => r.class_id));

    // 3. Map classes to their status
    return classes.map(cls => ({
        id: cls.id,
        name: cls.name,
        isMarked: markedClassIds.has(cls.id)
    }));
};
