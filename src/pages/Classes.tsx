import { useEffect, useState } from 'react';
import { School, User, Plus, Pencil, UserPlus, ShieldAlert } from 'lucide-react';
import { supabase } from '../lib/supabase';
import ClassModal from '../components/ClassModal';
import AssignTeacherModal from '../components/AssignTeacherModal';
import { getClasses, getTeacherAssignments, assignClassTeacher, type ClassData, type Teacher } from '../services/classes';
import { EmptyState } from '../components/EmptyState';
import Toast from '../components/Toast';

export default function Classes() {
    const [classes, setClasses] = useState<ClassData[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [teacherAssignments, setTeacherAssignments] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [editingClass, setEditingClass] = useState<ClassData | null>(null);
    const [assigningClass, setAssigningClass] = useState<ClassData | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const fetchData = async () => {
        try {
            setLoading(true);
            // 1. Get School ID
            const { data: schoolData } = await supabase
                .from('schools')
                .select('id')
                .limit(1)
                .single();

            if (!schoolData) {
                setLoading(false);
                return;
            }
            const schoolId = schoolData.id;

            // 2. Fetch Classes and Teachers via Service
            const { classes: classesList, teachers: teachersList } = await getClasses(schoolId);
            setClasses(classesList);
            setTeachers(teachersList);

            // 3. Fetch Teacher Assignments for Constraints
            const assignments = await getTeacherAssignments(schoolId);
            setTeacherAssignments(assignments);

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
        setEditingClass(null);
        setIsModalOpen(true);
    };

    const handleEditClick = (cls: ClassData) => {
        setEditingClass(cls);
        setIsModalOpen(true);
    };

    const handleAssignClick = (cls: ClassData) => {
        setAssigningClass(cls);
        setIsAssignModalOpen(true);
    };

    const handleSaveClass = async (name: string) => {
        // 1. Get School ID
        const { data: schoolData } = await supabase
            .from('schools')
            .select('id')
            .limit(1)
            .single();

        if (!schoolData) throw new Error('School not found');
        const schoolId = schoolData.id;

        // 2. Check for duplicate name
        const { data: existing } = await supabase
            .from('classes')
            .select('id')
            .eq('school_id', schoolId)
            .ilike('name', name)
            .maybeSingle();

        if (existing && (!editingClass || existing.id !== editingClass.id)) {
            throw new Error(`Class "${name}" already exists.`);
        }

        if (editingClass) {
            // Update
            const { error } = await supabase
                .from('classes')
                .update({ name })
                .eq('id', editingClass.id)
                .eq('school_id', schoolId);

            if (error) throw error;
            setSuccessMessage('Class details updated.');
        } else {
            // Create
            const { error } = await supabase
                .from('classes')
                .insert([{ name, school_id: schoolId }]);

            if (error) throw error;
            setSuccessMessage('Class created successfully.');
        }

        await fetchData();
    };

    const handleAssignTeacher = async (teacherId: string) => {
        if (!assigningClass) return;

        // 1. Get School ID
        const { data: schoolData } = await supabase
            .from('schools')
            .select('id')
            .limit(1)
            .single();

        if (!schoolData) throw new Error('School not found');

        // Determine success message based on whether we are assigning (new) or updating (replacement)
        const isUpdate = !!assigningClass.teacherId;

        // 2. Call Service to Assign (Service handles constraint logic)
        await assignClassTeacher(schoolData.id, assigningClass.id, teacherId);

        setSuccessMessage(isUpdate ? 'Class teacher updated.' : 'Class teacher assigned successfully.');
        await fetchData();
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <div className="text-gray-500">Loading classes...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Classes</h1>
                    <p className="text-gray-500 mt-1">Manage classes and teacher assignments</p>
                </div>
                <button
                    onClick={handleCreateClick}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    Create Class
                </button>
            </div>

            {classes.length === 0 ? (
                <EmptyState
                    title="No classes found"
                    description="Classes help organize students and attendance. Create a class to get started."
                    icon={School}
                    action={{
                        label: 'Create class',
                        onClick: handleCreateClick
                    }}
                    className="bg-white"
                />
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Class Name
                                </th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Class Teacher
                                </th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Students
                                </th>
                                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {classes.map((cls) => (
                                <tr key={cls.id} className="hover:bg-gray-50 transition-colors group">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            <div className="h-8 w-8 rounded bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm mr-3">
                                                {cls.name.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div className="text-sm font-medium text-gray-900">{cls.name}</div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center gap-2">
                                            {cls.teacherName ? (
                                                <div className="flex items-center text-sm text-gray-900">
                                                    <User className="w-4 h-4 mr-2 text-gray-400" />
                                                    {cls.teacherName}
                                                </div>
                                            ) : (
                                                // Fallback Display Logic
                                                <div className="flex flex-col">
                                                    <span className="text-sm text-gray-400 italic mb-0.5">Not assigned</span>
                                                    <span className="inline-flex items-center text-[10px] text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200 w-fit">
                                                        <ShieldAlert className="w-3 h-3 mr-1 text-gray-400" />
                                                        Fallback: Admin will handle
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm text-gray-500">
                                            {cls.studentCount} active
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => handleAssignClick(cls)}
                                                className="text-gray-400 hover:text-indigo-600 transition-colors"
                                                title="Assign Teacher"
                                            >
                                                <UserPlus className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleEditClick(cls)}
                                                className="text-gray-400 hover:text-blue-600 transition-colors"
                                                title="Edit Class"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <ClassModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSubmit={handleSaveClass}
                initialData={editingClass}
                title={editingClass ? 'Edit Class' : 'Create Class'}
            />

            <AssignTeacherModal
                isOpen={isAssignModalOpen}
                onClose={() => setIsAssignModalOpen(false)}
                onAssign={handleAssignTeacher}
                teachers={teachers}
                currentTeacherId={assigningClass?.teacherId || null}
                className={assigningClass?.name || ''}
                teacherAssignments={teacherAssignments}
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
