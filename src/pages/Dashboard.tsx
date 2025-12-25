import { useEffect, useState } from 'react';
import { BookOpen, Users, GraduationCap, CheckCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { EmptyState } from '../components/EmptyState';

export default function Dashboard() {
    const [stats, setStats] = useState({
        classes: 0,
        students: 0,
        teachers: 0,
        attendanceMarked: false,
        loading: true
    });

    useEffect(() => {
        async function fetchDashboardData() {
            try {
                // 1. Get School ID (assuming single school for now)
                const { data: schoolData } = await supabase
                    .from('schools')
                    .select('id')
                    .limit(1)
                    .single();

                if (!schoolData) {
                    // Handle case where no school exists or error
                    setStats(prev => ({ ...prev, loading: false }));
                    return;
                }

                const schoolId = schoolData.id;

                // 2. Run queries in parallel
                const [
                    { count: classesCount },
                    { count: studentsCount },
                    { count: teachersCount },
                    { data: attendanceData }
                ] = await Promise.all([
                    supabase
                        .from('classes')
                        .select('*', { count: 'exact', head: true })
                        .eq('school_id', schoolId),
                    supabase
                        .from('students')
                        .select('*', { count: 'exact', head: true })
                        .eq('school_id', schoolId)
                        .eq('is_active', true),
                    supabase
                        .from('teachers')
                        .select('*', { count: 'exact', head: true })
                        .eq('school_id', schoolId)
                        .eq('is_active', true),
                    supabase
                        .from('attendance')
                        .select('id')
                        .eq('school_id', schoolId)
                        .eq('date', new Date().toISOString().split('T')[0])
                        .limit(1)
                ]);

                setStats({
                    classes: classesCount || 0,
                    students: studentsCount || 0,
                    teachers: teachersCount || 0,
                    attendanceMarked: attendanceData ? attendanceData.length > 0 : false,
                    loading: false
                });

            } catch (error) {
                console.error('Error fetching dashboard data:', error);
                setStats(prev => ({ ...prev, loading: false }));
            }
        }

        fetchDashboardData();
    }, []);

    if (stats.loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <div className="text-gray-500">Loading dashboard data...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                    <p className="text-gray-500 mt-1">Overview of your school's attendance</p>
                </div>
                <div className="text-sm text-gray-500">
                    {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Metric 1 */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-50 rounded-lg">
                            <BookOpen className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">Total Classes</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.classes}</p>
                        </div>
                    </div>
                </div>

                {/* Metric 2 */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-indigo-50 rounded-lg">
                            <Users className="w-6 h-6 text-indigo-600" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">Total Students</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.students.toLocaleString()}</p>
                        </div>
                    </div>
                </div>

                {/* Metric 3 */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-purple-50 rounded-lg">
                            <GraduationCap className="w-6 h-6 text-purple-600" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">Total Teachers</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.teachers}</p>
                        </div>
                    </div>
                </div>

                {/* Metric 4 */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                    <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-lg ${stats.attendanceMarked ? 'bg-green-50' : 'bg-gray-50'}`}>
                            <CheckCircle className={`w-6 h-6 ${stats.attendanceMarked ? 'text-green-600' : 'text-gray-400'}`} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">Today's Status</p>
                            <p className={`text-lg font-bold ${stats.attendanceMarked ? 'text-green-700' : 'text-gray-500'}`}>
                                {stats.attendanceMarked ? 'Marked' : 'Not marked yet'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Dashboard Empty States */}
            {stats.classes === 0 ? (
                // Case A: No classes exist
                <EmptyState
                    title="You haven’t created any classes yet"
                    description="Create your first class to start adding students and marking attendance."
                    icon={BookOpen}
                    className="bg-white"
                />
            ) : !stats.attendanceMarked ? (
                // Case B: No attendance marked yet
                <EmptyState
                    title="No attendance marked today"
                    description="Select a class and mark attendance to see today’s status here."
                    icon={CheckCircle}
                    className="bg-white"
                />
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                    <p className="text-gray-500">Recent activity will appear here.</p>
                </div>
            )}
        </div>
    );
}
