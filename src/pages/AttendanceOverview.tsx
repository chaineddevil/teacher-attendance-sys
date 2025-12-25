import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Calendar, CheckCircle, BarChart3, Clock } from 'lucide-react';
import { getAttendanceOverview } from '../services/attendance';
import { EmptyState } from '../components/EmptyState';

interface ClassStatus {
    id: string;
    name: string;
    isMarked: boolean;
}

export default function AttendanceOverview() {
    const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [classes, setClasses] = useState<ClassStatus[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError(null);
            try {
                // Get fresh school ID (in a real app this might come from context)
                const { data: schoolData, error: schoolError } = await supabase
                    .from('schools')
                    .select('id')
                    .limit(1)
                    .single();

                if (schoolError) throw schoolError;
                if (!schoolData) throw new Error('No school found');

                const data = await getAttendanceOverview(schoolData.id, selectedDate);
                setClasses(data);
            } catch (err: any) {
                console.error('Error fetching overview:', err);
                setError(err.message || 'Failed to load attendance overview');
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [selectedDate]);

    const stats = {
        total: classes.length,
        marked: classes.filter(c => c.isMarked).length,
        pending: classes.filter(c => !c.isMarked).length
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Attendance Overview</h1>
                <p className="text-gray-500 mt-1">Review daily attendance status across all classes</p>
            </div>

            {/* Controls */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                <div className="w-full sm:w-64">
                    <label htmlFor="datePicker" className="block text-sm font-medium text-gray-700 mb-1">
                        View Status For
                    </label>
                    <div className="relative">
                        <input
                            type="date"
                            id="datePicker"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                        />
                        <Calendar className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="flex h-64 items-center justify-center">
                    <div className="text-gray-500">Loading status...</div>
                </div>
            ) : error ? (
                <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-200">
                    {error}
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                            <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                                <BarChart3 className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-500">Total Classes</p>
                                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                            </div>
                        </div>
                        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                            <div className="p-3 bg-green-50 text-green-600 rounded-lg">
                                <CheckCircle className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-500">Marked</p>
                                <p className="text-2xl font-bold text-gray-900">{stats.marked}</p>
                            </div>
                        </div>
                        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                            <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
                                <Clock className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-500">Pending</p>
                                <p className="text-2xl font-bold text-gray-900">{stats.pending}</p>
                            </div>
                        </div>
                    </div>

                    {/* No Attendance Alert - If classes exist but none marked */}
                    {classes.length > 0 && stats.marked === 0 && (
                        <div className="bg-amber-50 border border-amber-100 rounded-lg p-4 flex items-start gap-3">
                            <Clock className="w-5 h-5 text-amber-600 mt-0.5" />
                            <div>
                                <h3 className="text-sm font-medium text-amber-900">No attendance recorded for this date</h3>
                                <p className="text-sm text-amber-700 mt-1">
                                    Attendance hasn’t been marked for any class on this day.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Status Grid */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-4 border-b border-gray-100 bg-gray-50">
                            <h3 className="font-semibold text-gray-900">Class Status</h3>
                        </div>
                        <div className="divide-y divide-gray-100">
                            {classes.length === 0 ? (
                                <EmptyState
                                    title="No classes available"
                                    description="Create classes to start tracking attendance."
                                    icon={BarChart3}
                                    className="bg-white border-none shadow-none"
                                />
                            ) : (
                                classes.map((cls) => (
                                    <div key={cls.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                                        <div className="font-medium text-gray-900">{cls.name}</div>
                                        <div>
                                            {cls.isMarked ? (
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-100">
                                                    <CheckCircle className="w-3.5 h-3.5" />
                                                    Marked
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-100">
                                                    <Clock className="w-3.5 h-3.5" />
                                                    Not Marked
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
