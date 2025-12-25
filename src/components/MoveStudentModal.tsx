import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';

interface ClassOption {
    id: string;
    name: string;
}

interface MoveStudentModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (studentId: string, newClassId: string) => Promise<void>;
    student: { id: string; name: string; class_id: string; class_name: string } | null;
    classes: ClassOption[];
}

export default function MoveStudentModal({ isOpen, onClose, onConfirm, student, classes }: MoveStudentModalProps) {
    const [newClassId, setNewClassId] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    if (!isOpen || !student) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!newClassId) {
            setError('Please select a new class.');
            return;
        }

        if (newClassId === student.class_id) {
            setError('Please select a different class.');
            return;
        }

        setError(null);
        setSaving(true);

        try {
            await onConfirm(student.id, newClassId);
            onClose();
            setNewClassId('');
        } catch (err: any) {
            setError(err.message || 'Failed to move student');
        } finally {
            setSaving(false);
        }
    };

    const availableClasses = classes.filter(c => c.id !== student.class_id);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                    <h3 className="text-lg font-semibold text-gray-900">Move Student</h3>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-500 transition-colors"
                        disabled={saving}
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div className="bg-yellow-50 border border-yellow-100 rounded-lg p-3 flex gap-3 text-sm text-yellow-800">
                        <AlertTriangle className="w-5 h-5 shrink-0 text-yellow-600" />
                        <p>
                            This will move <strong>{student.name}</strong> to a new class.
                            Past attendance records will not be changed.
                        </p>
                    </div>

                    <div className="space-y-3 py-2">
                        <div>
                            <span className="text-sm font-medium text-gray-500 block mb-1">Current Class</span>
                            <div className="text-gray-900 font-medium bg-gray-50 px-3 py-2 rounded-lg border border-gray-200">
                                {student.class_name}
                            </div>
                        </div>

                        <div>
                            <label htmlFor="newClass" className="block text-sm font-medium text-gray-700 mb-1">
                                New Class <span className="text-red-500">*</span>
                            </label>
                            <select
                                id="newClass"
                                value={newClassId}
                                onChange={(e) => setNewClassId(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all bg-white"
                                disabled={saving}
                            >
                                <option value="">Select New Class</option>
                                {availableClasses.map((cls) => (
                                    <option key={cls.id} value={cls.id}>
                                        {cls.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {error && (
                        <p className="text-sm text-red-600 bg-red-50 p-2 rounded border border-red-100">
                            {error}
                        </p>
                    )}

                    <div className="flex justify-end gap-3 pt-2">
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
                            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                            disabled={saving}
                        >
                            {saving ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Moving...
                                </>
                            ) : (
                                'Confirm Change'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
