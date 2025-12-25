import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Calendar, Save, Check, AlertCircle, Lock, Users } from 'lucide-react';
import { getAttendance, markAttendance } from '../services/attendance';
import { EmptyState } from '../components/EmptyState';

interface ClassOption {
    id: string;
    name: string;
}

interface StudentData {
    id: string;
    name: string;
    roll_number: string;
}

type AttendanceStatus = 'present' | 'absent';

export default function Attendance() {
    const [classes, setClasses] = useState<ClassOption[]>([]);
    const [selectedClass, setSelectedClass] = useState<string>('');
    const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [students, setStudents] = useState<StudentData[]>([]);
    const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({});
    const [summary, setSummary] = useState<{ total: number; present: number; absent: number } | null>(null);
    const [isReadOnly, setIsReadOnly] = useState(false);

    const [loadingClasses, setLoadingClasses] = useState(true);
    const [loadingData, setLoadingData] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    // Fetch Classes on Mount
    useEffect(() => {
        const fetchClasses = async () => {
            try {
                setLoadingClasses(true);
                const { data: schoolData } = await supabase
                    .from('schools')
                    .select('id')
                    .limit(1)
                    .single();

                if (!schoolData) return;

                const { data, error } = await supabase
                    .from('classes')
                    .select('id, name')
                    .eq('school_id', schoolData.id)
                    .order('name');

                if (error) throw error;
                setClasses(data || []);
            } catch (error) {
                console.error('Error fetching classes:', error);
            } finally {
                setLoadingClasses(false);
            }
        };

        fetchClasses();
    }, []);

    // Fetch Students AND Attendance when Class or Date Changes
    useEffect(() => {
        if (!selectedClass || !selectedDate) {
            setStudents([]);
            setAttendance({});
            setSummary(null);
            setIsReadOnly(false);
            return;
        }

        const fetchData = async () => {
            try {
                setLoadingData(true);
                const { data: schoolData } = await supabase
                    .from('schools')
                    .select('id')
                    .limit(1)
                    .single();

                if (!schoolData) return;

                // 1. Fetch Students
                const { data: studentList, error: studentError } = await supabase
                    .from('students')
                    .select('id, name, roll_number')
                    .eq('class_id', selectedClass)
                    .eq('is_active', true)
                    .order('roll_number');

                if (studentError) throw studentError;
                setStudents(studentList || []);

                // 2. Fetch Existing Attendance
                try {
                    const { exists, records, summary } = await getAttendance(schoolData.id, selectedClass, selectedDate);

                    if (exists) {
                        setIsReadOnly(true);
                        setAttendance(records);
                        setSummary(summary || null);
                    } else {
                        setIsReadOnly(false);
                        setSummary(null);
                        // Initialize default attendance
                        const initialAttendance: Record<string, AttendanceStatus> = {};
                        (studentList || []).forEach(s => {
                            initialAttendance[s.id] = 'present';
                        });
                        setAttendance(initialAttendance);
                    }
                } catch (attendanceError) {
                    console.error('Error fetching attendance:', attendanceError);
                }

            } catch (error) {
                console.error('Error fetching data:', error);
            } finally {
                setLoadingData(false);
            }
        };

        fetchData();
    }, [selectedClass, selectedDate]);

    const handleToggle = (studentId: string) => {
        if (isReadOnly) return;
        setAttendance(prev => ({
            ...prev,
            [studentId]: prev[studentId] === 'present' ? 'absent' : 'present'
        }));
    };

    const [error, setError] = useState<{ title: string; message: string } | null>(null);

    const handleSave = async () => {
        if (!selectedClass || isReadOnly) return;

        setSaving(true);
        setSaveSuccess(false);
        setError(null);

        try {
            const { data: schoolData } = await supabase
                .from('schools')
                .select('id')
                .limit(1)
                .single();

            if (!schoolData) throw new Error('School not found');

            const attendanceRecords = students.map(student => ({
                studentId: student.id,
                status: attendance[student.id] || 'present'
            }));

            await markAttendance({
                schoolId: schoolData.id,
                classId: selectedClass,
                date: selectedDate,
                records: attendanceRecords
            });

            setSaveSuccess(true);
            setIsReadOnly(true); // Lock the UI immediately after successful save

            // Calculate and set summary immediately for instant feedback
            const total = students.length;
            const present = attendanceRecords.filter(r => r.status === 'present').length;
            setSummary({
                total,
                present,
                absent: total - present
            });

            // Reset success message after 3 seconds
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (err: any) {
            console.error('Error saving attendance:', err);

            if (err.message === 'INVALID_DATE') {
                setError({
                    title: 'Invalid date selected',
                    message: 'Attendance can only be marked for today or past dates. Please choose a valid date.'
                });
            } else if (err.message === 'ATTENDANCE_ALREADY_MARKED') {
                setError({
                    title: 'Attendance already saved',
                    message: 'Attendance has already been saved for this class today. Duplicate entries aren’t allowed.'
                });
            } else if (err.message === 'NO_ACTIVE_STUDENTS') {
                // Should be caught by guard state but good fallback
                setError({
                    title: 'No students in this class',
                    message: 'This class doesn’t have any students yet. Add students before marking attendance.'
                });
            } else {
                setError({
                    title: 'Couldn’t save attendance',
                    message: 'Something went wrong while saving attendance. Please try again.'
                });
            }
        } finally {
            setSaving(false);
        }
    };

    if (loadingClasses) {
        return (
            <div className="flex h-64 items-center justify-center">
                <div className="text-gray-500">Loading...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20"> {/* pb-20 for sticky footer space */}
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
                <p className="text-gray-500 mt-1">Mark daily attendance for a class</p>
            </div>

            {/* Control Bar */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                    <label htmlFor="classSelect" className="block text-sm font-medium text-gray-700 mb-1">
                        Select Class
                    </label>
                    <select
                        id="classSelect"
                        value={selectedClass}
                        onChange={(e) => setSelectedClass(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all bg-white"
                    >
                        <option value="">Select a class...</option>
                        {classes.map((cls) => (
                            <option key={cls.id} value={cls.id}>
                                {cls.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="w-full sm:w-48">
                    <label htmlFor="datePicker" className="block text-sm font-medium text-gray-700 mb-1">
                        Date
                    </label>
                    <div className="relative">
                        <input
                            type="date"
                            id="datePicker"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            disabled={!selectedClass}
                            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-gray-50 disabled:text-gray-400"
                        />
                        <Calendar className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
                    </div>
                </div>
            </div>

            {/* Guard States */}
            {!selectedClass ? (
                <EmptyState
                    title="Select a class"
                    description="Please select a class before marking attendance."
                    icon={AlertCircle}
                    className="bg-white border-dashed"
                />
            ) : loadingData ? (
                <div className="flex h-64 items-center justify-center bg-white rounded-xl shadow-sm border border-gray-100">
                    <div className="text-gray-500">Loading data...</div>
                </div>
            ) : students.length === 0 ? (
                <EmptyState
                    title="No students in this class"
                    description="This class doesn’t have any students yet. Add students before marking attendance."
                    icon={Users}
                    className="bg-white"
                />
            ) : (
                <div className="space-y-4">
                    {/* Read-Only Banner OR Not Marked Banner */}
                    {isReadOnly ? (
                        <div className="space-y-4">
                            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-start gap-3">
                                <Lock className="w-5 h-5 text-blue-600 mt-0.5" />
                                <div>
                                    <h3 className="text-sm font-medium text-blue-900">Attendance already marked</h3>
                                    <p className="text-sm text-blue-700 mt-1">
                                        Attendance for this class and date has already been recorded. You can view the records, but changes aren’t allowed.
                                    </p>
                                </div>
                            </div>

                            {/* Summary showing the counts */}
                            {summary && (
                                <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center divide-x divide-gray-200">
                                    <div className="px-4 first:pl-0">
                                        <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Total</div>
                                        <div className="text-lg font-semibold text-gray-900">{summary.total}</div>
                                    </div>
                                    <div className="px-4">
                                        <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Present</div>
                                        <div className="text-lg font-semibold text-green-600">{summary.present}</div>
                                    </div>
                                    <div className="px-4">
                                        <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Absent</div>
                                        <div className="text-lg font-semibold text-red-600">{summary.absent}</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="bg-yellow-50 border border-yellow-100 rounded-lg p-4 flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                            <div>
                                <h3 className="text-sm font-medium text-yellow-900">Attendance not marked yet</h3>
                                <p className="text-sm text-yellow-700 mt-1">
                                    Mark each student as present or absent, then save to record attendance.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Attendance List */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                                            Roll No
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Student Name
                                        </th>
                                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-48">
                                            Status
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {students.map((student) => {
                                        const status = attendance[student.id];
                                        const isPresent = status === 'present';

                                        return (
                                            <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                    {student.roll_number}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <div className="h-8 w-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 font-bold shrink-0 text-xs">
                                                            {student.name.charAt(0)}
                                                        </div>
                                                        <div className="ml-3 text-sm font-medium text-gray-900">
                                                            {student.name}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right">
                                                    <button
                                                        onClick={() => handleToggle(student.id)}
                                                        disabled={isReadOnly}
                                                        className={`relative inline-flex h-8 w-32 items-center rounded-lg px-0.5 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 border ${isPresent
                                                            ? 'bg-green-50 border-green-200 text-green-700'
                                                            : 'bg-red-50 border-red-200 text-red-700'
                                                            } ${isReadOnly ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                    >
                                                        <span className="sr-only">Toggle Attendance</span>
                                                        <span
                                                            className={`absolute inset-y-0.5 left-0.5 flex w-[3.8rem] items-center justify-center rounded-md text-xs font-medium shadow-sm transition-transform bg-white ${isPresent ? 'translate-x-0 border border-green-100' : 'translate-x-[3.8rem] border border-red-100'
                                                                }`}
                                                        >
                                                            {isPresent ? 'Present' : 'Absent'}
                                                        </span>
                                                        <span className="flex w-full justify-between px-3 text-[10px] font-bold uppercase tracking-wider opacity-0">
                                                            <span>Present</span>
                                                            <span>Absent</span>
                                                        </span>
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Sticky Action Bar */}
            <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 bg-white border-t border-gray-200 flex items-center justify-between z-10 transition-transform duration-200">
                <div className="text-sm text-gray-500">
                    {selectedClass && students.length > 0 && (
                        <span>
                            Total: <span className="font-medium text-gray-900">{students.length}</span> students
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-4">
                    {/* Read-only explanation text for disabled controls */}
                    {isReadOnly && (
                        <span className="text-sm text-gray-500 italic hidden sm:inline">
                            Attendance cannot be edited once saved.
                        </span>
                    )}

                    {error && (
                        <div className="bg-red-50 px-3 py-1.5 rounded-lg border border-red-100 flex items-start gap-2 max-w-sm">
                            <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs font-semibold text-red-800">{error.title}</p>
                                <p className="text-xs text-red-600">{error.message}</p>
                            </div>
                        </div>
                    )}
                    {saveSuccess && (
                        <span className="text-sm text-green-600 font-medium animate-fade-in flex items-center gap-1">
                            <Check className="w-4 h-4" />
                            Attendance saved successfully.
                        </span>
                    )}
                    {!isReadOnly && (
                        <button
                            onClick={handleSave}
                            disabled={!selectedClass || students.length === 0 || saving}
                            className="bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all shadow-sm hover:shadow active:scale-95"
                        >
                            {saving ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save className="w-4 h-4" />
                                    Save Attendance
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
