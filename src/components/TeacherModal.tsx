import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

interface TeacherModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: { name: string; isActive: boolean }) => Promise<void>;
    initialData?: { name: string; is_active: boolean } | null;
    title: string;
}

export default function TeacherModal({ isOpen, onClose, onSubmit, initialData, title }: TeacherModalProps) {
    const [name, setName] = useState('');
    const [isActive, setIsActive] = useState(true);
    const [error, setError] = useState<{ title: string; message: string } | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setName(initialData?.name || '');
            setIsActive(initialData?.is_active ?? true);
            setError(null);
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!name.trim()) {
            setError({
                title: 'Teacher name required',
                message: 'Please enter the teacher’s name to continue.'
            });
            return;
        }

        setError(null);
        setSaving(true);

        try {
            await onSubmit({
                name: name.trim(),
                isActive
            });
            onClose();
        } catch (err: any) {
            if (err.code === '23505') {
                setError({
                    title: 'Teacher already exists',
                    message: 'A teacher with this name already exists. Please check the list or use a different name.'
                });
            } else {
                setError({
                    title: 'Couldn’t save teacher',
                    message: 'Something went wrong while saving. Please try again.'
                });
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                    <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-500 transition-colors"
                        disabled={saving}
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                            Teacher Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                            disabled={saving}
                            placeholder="e.g. John Doe"
                        />
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={isActive}
                                onChange={(e) => setIsActive(e.target.checked)}
                                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300"
                                disabled={saving}
                            />
                            <span className="text-sm font-medium text-gray-700">Active Teacher</span>
                        </label>
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-100 rounded-lg p-3">
                            <h4 className="text-sm font-semibold text-red-800">{error.title}</h4>
                            <p className="text-sm text-red-600 mt-0.5">{error.message}</p>
                        </div>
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
                                    Saving...
                                </>
                            ) : (
                                'Save Teacher'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
