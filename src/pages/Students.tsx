import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Pencil, ArrowRightLeft, Users } from 'lucide-react';
import StudentModal from '../components/StudentModal';
import MoveStudentModal from '../components/MoveStudentModal';
import { EmptyState } from '../components/EmptyState';
import Toast from '../components/Toast';

interface StudentData {
    id: string;
    name: string;
    roll_number: string;
    is_active: boolean;
    class_id: string;
    classes: {
        name: string;
    } | null;
}

interface ClassOption {
    id: string;
    name: string;
}

export default function Students() {
    const [students, setStudents] = useState<StudentData[]>([]);
    const [classes, setClasses] = useState<ClassOption[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<StudentData | null>(null);
    const [movingStudent, setMovingStudent] = useState<{ id: string; name: string; class_id: string; class_name: string } | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const fetchData = async () => {
        try {
            setLoading(true);
            const { data: schoolData } = await supabase
                .from('schools')
                .select('id')
                .limit(1)
                .single();

            if (!schoolData) {
                setLoading(false);
                return;
            }

            // Fetch students
            const { data: studentsData, error: studentsError } = await supabase
                .from('students')
                .select('id, name, roll_number, is_active, class_id, classes(name)')
                .eq('school_id', schoolData.id)
                .order('roll_number');

            if (studentsError) throw studentsError;

            // Fetch classes for dropdown
            const { data: classesData, error: classesError } = await supabase
                .from('classes')
                .select('id, name')
                .eq('school_id', schoolData.id)
                .order('name');

            if (classesError) throw classesError;

            setStudents(studentsData as any[] || []);
            setClasses(classesData || []);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleCreateClick = () => {
        setEditingStudent(null);
        setIsModalOpen(true);
    };

    const handleEditClick = (student: StudentData) => {
        setEditingStudent(student);
        setIsModalOpen(true);
    };

    const handleMoveClick = (student: StudentData) => {
        const className = Array.isArray(student.classes)
            ? student.classes[0]?.name
            : student.classes?.name || 'Unassigned';

        setMovingStudent({
            id: student.id,
            name: student.name,
            class_id: student.class_id,
            class_name: className
        });
        setIsMoveModalOpen(true);
    };

    const handleMoveConfirm = async (studentId: string, newClassId: string) => {
        const { data: schoolData } = await supabase
            .from('schools')
            .select('id')
            .limit(1)
            .single();

        if (!schoolData) throw new Error('School not found');
        const schoolId = schoolData.id;

        // Check for Rol Number conflict in new class
        // We find the current student's roll number to check against new class
        const student = students.find(s => s.id === studentId);
        if (!student) throw new Error('Student not found');

        const { data: existing } = await supabase
            .from('students')
            .select('id')
            .eq('school_id', schoolId)
            .eq('class_id', newClassId)
            .ilike('roll_number', student.roll_number)
            .maybeSingle();

        if (existing) {
            const className = classes.find(c => c.id === newClassId)?.name || 'target class';
            throw new Error(`Roll number "${student.roll_number}" already exists in ${className}. Please edit the roll number first.`);
        }

        const { error } = await supabase
            .from('students')
            .update({ class_id: newClassId })
            .eq('id', studentId)
            .eq('school_id', schoolId);

        if (error) throw error;
        setSuccessMessage('Student moved to the new class.');
        await fetchData();
    };

    const handleSave = async (data: { name: string; rollNumber: string; classId: string; isActive: boolean }) => {
        const { data: schoolData } = await supabase
            .from('schools')
            .select('id')
            .limit(1)
            .single();

        if (!schoolData) throw new Error('School not found');
        const schoolId = schoolData.id;

        // Check Roll Number Uniqueness within the SAME CLASS
        const { data: existing } = await supabase
            .from('students')
            .select('id')
            .eq('school_id', schoolId)
            .eq('class_id', data.classId)
            .ilike('roll_number', data.rollNumber)
            .maybeSingle();

        if (existing && (!editingStudent || existing.id !== editingStudent.id)) {
            throw new Error('DUPLICATE_ROLL_NUMBER');
        }

        if (editingStudent) {
            // Edit
            const { error } = await supabase
                .from('students')
                .update({
                    name: data.name,
                    roll_number: data.rollNumber,
                    class_id: data.classId,
                    is_active: data.isActive
                })
                .eq('id', editingStudent.id)
                .eq('school_id', schoolId);

            if (error) throw error;
            setSuccessMessage('Student details updated.');
        } else {
            // Create
            const { error } = await supabase
                .from('students')
                .insert([{
                    name: data.name,
                    roll_number: data.rollNumber,
                    class_id: data.classId,
                    school_id: schoolId,
                    is_active: data.isActive
                }]);

            if (error) throw error;
            setSuccessMessage('Student created successfully.');
        }

        await fetchData();
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <div className="text-gray-500">Loading students...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Students</h1>
                    <p className="text-gray-500 mt-1">Manage students and their class assignments</p>
                </div>
                <button
                    onClick={handleCreateClick}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    Create Student
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                {students.length === 0 ? (
                    <EmptyState
                        title="No students added yet"
                        description="Add students and assign them to classes before marking attendance."
                        icon={Users} // Using Users for students as well, appropriate.
                        className="bg-white border-none shadow-none"
                    />
                ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Student Name
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Roll Number
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Class
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {students.map((student) => (
                                <tr key={student.id} className="hover:bg-gray-50 transition-colors group">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold shrink-0">
                                                {student.name.charAt(0)}
                                            </div>
                                            <div className="ml-4">
                                                <div className="text-sm font-medium text-gray-900">
                                                    {student.name}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {student.roll_number}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                        {Array.isArray(student.classes)
                                            ? student.classes[0]?.name
                                            : student.classes?.name || 'Unassigned'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${student.is_active
                                            ? 'bg-green-100 text-green-800'
                                            : 'bg-gray-100 text-gray-800'
                                            }`}>
                                            {student.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => handleMoveClick(student)}
                                                className="text-gray-400 hover:text-orange-600 transition-colors"
                                                title="Move Student"
                                            >
                                                <ArrowRightLeft className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleEditClick(student)}
                                                className="text-gray-400 hover:text-blue-600 transition-colors"
                                                title="Edit Student"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <StudentModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSubmit={handleSave}
                initialData={editingStudent}
                classes={classes}
                title={editingStudent ? 'Edit Student' : 'Create Student'}
            />

            <MoveStudentModal
                isOpen={isMoveModalOpen}
                onClose={() => setIsMoveModalOpen(false)}
                onConfirm={handleMoveConfirm}
                student={movingStudent}
                classes={classes}
            />

            {successMessage && (
                <Toast
                    message={successMessage}
                    onClose={() => setSuccessMessage(null)}
                />
            )}
        </div>
    );
}
