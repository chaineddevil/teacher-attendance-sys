import { useState, useEffect } from 'react';
import { X, UserCheck, AlertTriangle } from 'lucide-react';

interface Teacher {
    id: string;
    name: string;
}

interface AssignTeacherModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAssign: (teacherId: string) => Promise<void>;
    teachers: Teacher[];
    currentTeacherId: string | null;
    className: string;
    teacherAssignments: Record<string, string>; // Map of teacherId -> className
}

export default function AssignTeacherModal({
    isOpen,
    onClose,
    onAssign,
    teachers,
    currentTeacherId,
    className,
    teacherAssignments
}: AssignTeacherModalProps) {
    const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
    const [error, setError] = useState<{ title: string; message: string; type?: 'error' | 'warning' } | null>(null);
    const [saving, setSaving] = useState(false);
    const [confirmationPending, setConfirmationPending] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setSelectedTeacherId(currentTeacherId || '');
            setError(null);
            setConfirmationPending(false);
        }
    }, [isOpen, currentTeacherId]);

    // Reset confirmation if user changes selection
    const handleTeacherChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedTeacherId(e.target.value);
        setError(null);
        setConfirmationPending(false);
    };

    const selectedTeacherAssignment = selectedTeacherId && selectedTeacherId !== currentTeacherId
        ? teacherAssignments[selectedTeacherId]
        : null;

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!selectedTeacherId) {
            setError({
                title: 'No teacher selected',
                message: 'Please select a teacher.'
            });
            return;
        }

        if (selectedTeacherId === currentTeacherId) {
            onClose();
            return;
        }

        if (teacherAssignments[selectedTeacherId]) {
            setError({
                title: 'Teacher already assigned',
                message: 'This teacher is already assigned to another class. A teacher can be the main class teacher for only one class.'
            });
            return;
        }

        // Confirmation Step for Replacement
        if (currentTeacherId && !confirmationPending) {
            setError({
                title: 'Change class teacher?',
                message: 'This will replace the current class teacher. The previous assignment will be removed.',
                type: 'warning'
            });
            setConfirmationPending(true);
            return;
        }

        setError(null);
        setSaving(true);

        try {
            await onAssign(selectedTeacherId);
            onClose();
        } catch (err: any) {
            setError({
                title: 'Unable to assign teacher',
                message: 'We couldn’t assign this teacher right now. Please try again or choose a different teacher.'
            });
            setConfirmationPending(false);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden animate-fade-in-up">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                    <h3 className="text-lg font-semibold text-gray-900">Assign Teacher</h3>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-500 transition-colors"
                        disabled={saving}
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6">
                    <div className="mb-6">
                        <p className="text-sm text-gray-500">Assigning class teacher for:</p>
                        <p className="text-lg font-medium text-gray-900">{className}</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="teacher" className="block text-sm font-medium text-gray-700 mb-1">
                                Select Teacher
                            </label>
                            <select
                                id="teacher"
                                value={selectedTeacherId}
                                onChange={handleTeacherChange}
                                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all bg-white ${selectedTeacherAssignment ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-gray-300'
                                    }`}
                                disabled={saving}
                            >
                                <option value="">Select a teacher...</option>
                                {teachers.map((teacher) => {
                                    const isAssigned = teacherAssignments[teacher.id];
                                    const assignmentText = isAssigned && teacher.id !== currentTeacherId
                                        ? ` (Already assigned to ${isAssigned})`
                                        : '';

                                    return (
                                        <option key={teacher.id} value={teacher.id} disabled={!!isAssigned && teacher.id !== currentTeacherId}>
                                            {teacher.name}{assignmentText}
                                        </option>
                                    );
                                })}
                            </select>

                            {selectedTeacherAssignment && (
                                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                                    <div>
                                        <h4 className="text-sm font-semibold text-amber-800">Teacher already assigned</h4>
                                        <p className="text-xs text-amber-700 mt-0.5">
                                            This teacher is already assigned to another class. A teacher can be the main class teacher for only one class.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {teachers.length === 0 && (
                                <p className="mt-2 text-sm text-amber-600 bg-amber-50 p-2 rounded border border-amber-100">
                                    No teachers found. Please add teachers to the system first.
                                </p>
                            )}

                            {error && !selectedTeacherAssignment && (
                                <div className={`mt-3 p-3 rounded-lg border flex items-start gap-2 ${error.type === 'warning' ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-100'}`}>
                                    {error.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />}
                                    <div>
                                        <h4 className={`text-sm font-semibold ${error.type === 'warning' ? 'text-amber-800' : 'text-red-800'}`}>{error.title}</h4>
                                        <p className={`text-sm mt-0.5 ${error.type === 'warning' ? 'text-amber-700' : 'text-red-600'}`}>{error.message}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end gap-3 pt-4">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-200"
                                disabled={saving}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className={`px-4 py-2 text-sm font-medium text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${confirmationPending ? 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500' : 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'}`}
                                disabled={saving || !selectedTeacherId || !!selectedTeacherAssignment}
                            >
                                {saving ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Assigning...
                                    </>
                                ) : (
                                    <>
                                        {confirmationPending ? <AlertTriangle className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                                        {confirmationPending ? 'Confirm Change' : 'Assign Teacher'}
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
