import { LayoutDashboard, Users, Calculator, School, ClipboardCheck } from 'lucide-react';

export const navigationItems = [
    {
        name: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
    },
    {
        name: 'Classes',
        path: '/classes',
        icon: School,
    },
    {
        name: 'Directory',
        path: '/directory',
        icon: Users,
    },
    {
        name: 'Students',
        path: '/students',
        icon: Users,
    },
    {
        name: 'Attendance',
        path: '/attendance',
        icon: Calculator,
    },
    {
        name: 'Overview',
        path: '/attendance/overview',
        icon: ClipboardCheck,
    },
];
