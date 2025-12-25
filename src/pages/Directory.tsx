import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Pencil, Users } from 'lucide-react';
import TeacherModal from '../components/TeacherModal';
import { EmptyState } from '../components/EmptyState';
import Toast from '../components/Toast';

interface TeacherData {
    id: string;
    school_id: string;
    name: string;
    is_active: boolean;
}

export default function Directory() {
    const [teachers, setTeachers] = useState<TeacherData[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTeacher, setEditingTeacher] = useState<TeacherData | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const fetchTeachers = async () => {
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

            const { data, error } = await supabase
                .from('teachers')
                .select('*')
                .eq('school_id', schoolData.id)
                .order('name');

            if (error) throw error;
            setTeachers(data || []);
        } catch (error) {
            console.error('Error fetching teachers:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTeachers();
    }, []);

    const handleCreateClick = () => {
        setEditingTeacher(null);
        setIsModalOpen(true);
    };

    const handleEditClick = (teacher: TeacherData) => {
        setEditingTeacher(teacher);
        setIsModalOpen(true);
    };

    const handleSave = async (data: { name: string; isActive: boolean }) => {
        const { data: schoolData } = await supabase
            .from('schools')
            .select('id')
            .limit(1)
            .single();

        if (!schoolData) throw new Error('School not found');
        const schoolId = schoolData.id;

        // Check Duplication (Name must be unique within school)
        const { data: existing } = await supabase
            .from('teachers')
            .select('id')
            .eq('school_id', schoolId)
            .ilike('name', data.name)
            .maybeSingle();

        if (existing && (!editingTeacher || existing.id !== editingTeacher.id)) {
            throw new Error(`Teacher "${data.name}" already exists.`);
        }

        if (editingTeacher) {
            // Edit
            const { error } = await supabase
                .from('teachers')
                .update({
                    name: data.name,
                    is_active: data.isActive
                })
                .eq('id', editingTeacher.id)
                .eq('school_id', schoolId);

            if (error) throw error;
            setSuccessMessage('Teacher details updated.');
        } else {
            // Create
            const { error } = await supabase
                .from('teachers')
                .insert([{
                    name: data.name,
                    school_id: schoolId,
                    is_active: data.isActive
                }]);

            if (error) throw error;
            setSuccessMessage('Teacher created successfully.');
        }

        await fetchTeachers();
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <div className="text-gray-500">Loading directory...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Directory</h1>
                    <p className="text-gray-500 mt-1">Manage teachers and staff</p>
                </div>
                <button
                    onClick={handleCreateClick}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    Create Teacher
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                {teachers.length === 0 ? (
                    <EmptyState
                        title="No teachers added yet"
                        description="Add teachers so they can be assigned to classes for attendance."
                        icon={Users}
                        className="bg-white border-none shadow-none"
                    />
                ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Name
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
                            {teachers.map((teacher) => (
                                <tr key={teacher.id} className="hover:bg-gray-50 transition-colors group">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold shrink-0">
                                                {teacher.name.charAt(0)}
                                            </div>
                                            <div className="ml-4">
                                                <div className="text-sm font-medium text-gray-900">
                                                    {teacher.name}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${teacher.is_active
                                            ? 'bg-green-100 text-green-800'
                                            : 'bg-gray-100 text-gray-800'
                                            }`}>
                                            {teacher.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <button
                                            onClick={() => handleEditClick(teacher)}
                                            className="text-gray-400 hover:text-blue-600 transition-colors"
                                            title="Edit Teacher"
                                        >
                                            <Pencil className="w-4 h-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <TeacherModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSubmit={handleSave}
                initialData={editingTeacher}
                title={editingTeacher ? 'Edit Teacher' : 'Create Teacher'}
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
