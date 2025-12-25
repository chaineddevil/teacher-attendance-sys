import { supabase } from '../lib/supabase';

export interface ClassData {
    id: string;
    name: string;
    teacherName: string | null;
    teacherId: string | null;
    studentCount: number;
}

export interface Teacher {
    id: string;
    name: string;
}

export interface TeacherAssignment {
    teacherId: string;
    className: string;
}

export const getClasses = async (schoolId: string): Promise<{ classes: ClassData[]; teachers: Teacher[] }> => {
    // 1. Fetch Classes
    const { data: classesData, error: classesError } = await supabase
        .from('classes')
        .select('id, name')
        .eq('school_id', schoolId)
        .order('name');

    if (classesError) throw new Error(`Failed to fetch classes: ${classesError.message}`);

    // 2. Fetch Class Teachers (Linked to Teachers)
    const { data: teacherMapData, error: teacherError } = await supabase
        .from('class_teachers')
        .select(`
            class_id,
            teacher_id,
            teachers (
                name
            )
        `)
        .eq('school_id', schoolId);

    if (teacherError) console.error('Error fetching class teachers', teacherError);

    // 3. Fetch Active Students (for counting)
    const { data: studentsData, error: studentsError } = await supabase
        .from('students')
        .select('class_id')
        .eq('school_id', schoolId)
        .eq('is_active', true);

    if (studentsError) console.error('Error fetching students', studentsError);

    // 4. Fetch All Teachers (for assignment dropdown)
    const { data: allTeachers, error: allTeachersError } = await supabase
        .from('teachers')
        .select('id, name')
        .eq('school_id', schoolId)
        .eq('is_active', true)
        .order('name');

    if (allTeachersError) console.error('Error fetching all teachers', allTeachersError);

    // Process Data
    const classes: ClassData[] = classesData?.map((cls) => {
        // Find teacher
        const teacherEntry = teacherMapData?.find((t: any) => t.class_id === cls.id);
        let teacherName = null;
        let teacherId = null;

        if (teacherEntry) {
            teacherId = teacherEntry.teacher_id;
            if (teacherEntry.teachers) {
                const t = teacherEntry.teachers as any;
                if (Array.isArray(t)) {
                    if (t.length > 0) teacherName = t[0].name;
                } else {
                    teacherName = t.name;
                }
            }
        }

        // Count students
        const count = studentsData?.filter((s) => s.class_id === cls.id).length || 0;

        return {
            id: cls.id,
            name: cls.name,
            teacherName,
            teacherId,
            studentCount: count,
        };
    }) || [];

    return { classes, teachers: allTeachers || [] };
};

export const getTeacherAssignments = async (schoolId: string): Promise<Record<string, string>> => {
    const { data, error } = await supabase
        .from('class_teachers')
        .select('teacher_id, classes(name)')
        .eq('school_id', schoolId);

    if (error) throw new Error(`Failed to fetch assignments: ${error.message}`);

    const assignments: Record<string, string> = {};
    data?.forEach((row: any) => {
        if (row.teacher_id && row.classes) {
            assignments[row.teacher_id] = row.classes.name;
        }
    });

    return assignments;
};

export const assignClassTeacher = async (schoolId: string, classId: string, teacherId: string) => {
    // 1. Check if teacher is already assigned to ANOTHER class
    // We check for active assignments for this teacher
    const { data: existingAssignment, error: existingError } = await supabase
        .from('class_teachers')
        .select('class_id, classes(name)')
        .eq('teacher_id', teacherId)
        .neq('class_id', classId) // excluding current class if valid re-assignment
        .limit(1)
        .maybeSingle();

    if (existingError) throw new Error(`Failed to check assignments: ${existingError.message}`);

    if (existingAssignment) {
        const assignedClassName = (existingAssignment.classes as any)?.name || 'another class';
        throw new Error(`This teacher is already assigned to ${assignedClassName}. A teacher can be the primary class teacher for only one class.`);
    }

    // 2. Delete existing assignment for THIS class (Reassignment / Cleanup)
    // Ensures a class only has ONE teacher
    const { error: deleteError } = await supabase
        .from('class_teachers')
        .delete()
        .eq('class_id', classId)
        .eq('school_id', schoolId);

    if (deleteError) throw new Error(`Failed to remove old teacher: ${deleteError.message}`);

    // 3. Insert new assignment
    const { error: insertError } = await supabase
        .from('class_teachers')
        .insert([{
            class_id: classId,
            teacher_id: teacherId,
            school_id: schoolId
        }]);

    if (insertError) throw new Error(`Failed to assign teacher: ${insertError.message}`);
};
