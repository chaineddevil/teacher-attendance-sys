import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

interface ClassModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (name: string) => Promise<void>;
    initialData?: { name: string } | null;
    title: string;
}

export default function ClassModal({ isOpen, onClose, onSubmit, initialData, title }: ClassModalProps) {
    const [name, setName] = useState('');
    const [error, setError] = useState<{ title: string; message: string } | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setName(initialData?.name || '');
            setError(null);
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmedName = name.trim();
        if (!trimmedName) {
            setError({
                title: 'Class name required',
                message: 'Please enter a class name to continue.'
            });
            return;
        }

        setError(null);
        setSaving(true);

        try {
            await onSubmit(trimmedName);
            onClose();
        } catch (err: any) {
            // Postgres unique violation code
            if (err.code === '23505') {
                setError({
                    title: 'Class already exists',
                    message: 'A class with this name already exists. Try using a different name.'
                });
            } else {
                setError({
                    title: 'Couldn’t save class',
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
                        <label htmlFor="className" className="block text-sm font-medium text-gray-700 mb-1">
                            Class Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="className"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Class 10 A"
                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all ${error ? 'border-red-300 focus:ring-red-200' : 'border-gray-300'
                                }`}
                            disabled={saving}
                            autoFocus
                        />
                        {error && (
                            <div className="mt-3 bg-red-50 border border-red-100 rounded-lg p-3">
                                <h4 className="text-sm font-semibold text-red-800">{error.title}</h4>
                                <p className="text-sm text-red-600 mt-0.5">{error.message}</p>
                            </div>
                        )}
                    </div>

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
                                'Save Class'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
