import { useEffect } from 'react';
import { Check } from 'lucide-react';

interface ToastProps {
    message: string;
    onClose: () => void;
    duration?: number;
}

export default function Toast({ message, onClose, duration = 3000 }: ToastProps) {
    useEffect(() => {
        const timer = setTimeout(() => {
            onClose();
        }, duration);

        return () => clearTimeout(timer);
    }, [duration, onClose]);

    return (
        <div className="fixed bottom-6 right-6 z-50 animate-fade-in-up">
            <div className="bg-gray-900 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
                <div className="bg-green-500 rounded-full p-0.5 text-gray-900">
                    <Check className="w-3 h-3 stroke-[3]" />
                </div>
                <p className="text-sm font-medium">{message}</p>
            </div>
        </div>
    );
}
