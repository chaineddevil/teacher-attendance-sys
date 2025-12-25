import { describe, it, expect, vi, beforeEach } from 'vitest';
import { checkAttendanceEligibility, getAttendance } from '../services/attendance';
import { supabase } from '../lib/supabase';

// Mock Supabase
vi.mock('../lib/supabase', () => ({
    supabase: {
        from: vi.fn(),
    },
}));

describe('Attendance Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('checkAttendanceEligibility', () => {
        const createMockChain = (data: any, error: any = null, count: number | null = null) => {
            const chain = {
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                single: vi.fn().mockResolvedValue({ data, error }),
                maybeSingle: vi.fn().mockResolvedValue({ data, error }),
                limit: vi.fn().mockReturnThis(),
                then: vi.fn().mockImplementation((cb) => cb({ data, error, count })) // for await
            };
            return chain;
        };

        const setupMocks = (
            classData: any = { id: 'c1' },
            studentCount: number = 5,
            existingAttendance: any = null,
            teacherAssignment: any = null
        ) => {
            (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'classes') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: classData, error: classData ? null : { message: 'Not found' } })
                    };
                }
                if (table === 'students') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        // Fixed: Must take callbacks for thenable
                        then: vi.fn().mockImplementation((resolve) => resolve({ count: studentCount, error: null }))
                    };
                }
                if (table === 'attendance') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        limit: vi.fn().mockReturnThis(),
                        maybeSingle: vi.fn().mockResolvedValue({ data: existingAttendance, error: null })
                    };
                }
                if (table === 'class_teachers') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        maybeSingle: vi.fn().mockResolvedValue({ data: teacherAssignment, error: null })
                    };
                }
                return createMockChain(null); // Fallback
            });
        };

        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

        it('Rule 1: should return CLASS_NOT_FOUND if class does not exist', async () => {
            setupMocks(null);

            const result = await checkAttendanceEligibility('s1', 'c1', yesterday);
            expect(result).toEqual({ eligible: false, reason: 'CLASS_NOT_FOUND' });

            expect(supabase.from).toHaveBeenCalledWith('classes');
            expect(supabase.from).not.toHaveBeenCalledWith('students');
        });

        it('Rule 2: should return NO_ACTIVE_STUDENTS if class has 0 students', async () => {
            setupMocks({ id: 'c1' }, 0);

            const result = await checkAttendanceEligibility('s1', 'c1', yesterday);
            expect(result).toEqual({ eligible: false, reason: 'NO_ACTIVE_STUDENTS' });

            expect(supabase.from).toHaveBeenCalledWith('classes');
            expect(supabase.from).toHaveBeenCalledWith('students');
            expect(supabase.from).not.toHaveBeenCalledWith('attendance');
        });

        it('Rule 3: should return ATTENDANCE_ALREADY_MARKED if attendance exists', async () => {
            setupMocks({ id: 'c1' }, 5, { id: 'a1' });

            const result = await checkAttendanceEligibility('s1', 'c1', yesterday);
            expect(result).toEqual({ eligible: false, reason: 'ATTENDANCE_ALREADY_MARKED' });

            expect(supabase.from).toHaveBeenCalledWith('classes');
            expect(supabase.from).toHaveBeenCalledWith('students');
            expect(supabase.from).toHaveBeenCalledWith('attendance');
        });

        it('Rule 4: should return INVALID_DATE if date is in future', async () => {
            setupMocks({ id: 'c1' }, 5, null);

            const result = await checkAttendanceEligibility('s1', 'c1', tomorrow);
            expect(result).toEqual({ eligible: false, reason: 'INVALID_DATE' });

            expect(supabase.from).toHaveBeenCalledWith('classes');
            expect(supabase.from).toHaveBeenCalledWith('students');
            expect(supabase.from).toHaveBeenCalledWith('attendance');
        });

        it('Rule 5: should resolve Admin responsibility if no teacher assigned', async () => {
            setupMocks({ id: 'c1' }, 5, null, null);

            const result = await checkAttendanceEligibility('s1', 'c1', yesterday);
            expect(result).toEqual({ eligible: true, resolvedResponsibility: 'Admin' });
        });

        it('Rule 5: should resolve Primary Teacher responsibility if assigned', async () => {
            setupMocks({ id: 'c1' }, 5, null, { teachers: { name: 'Mrs. Krabappel' } });

            const result = await checkAttendanceEligibility('s1', 'c1', yesterday);
            expect(result).toEqual({ eligible: true, resolvedResponsibility: 'Mrs. Krabappel' });
        });

        it('should handle array return from supabase join key', async () => {
            setupMocks({ id: 'c1' }, 5, null, { teachers: [{ name: 'Mr. Skinner' }] });
            const result = await checkAttendanceEligibility('s1', 'c1', yesterday);
            expect(result).toEqual({ eligible: true, resolvedResponsibility: 'Mr. Skinner' });
        });
    });

    describe('getAttendance', () => {
        it('should return exists=false when no records found', async () => {
            (supabase.from as any).mockImplementation(() => ({
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                then: vi.fn().mockImplementation((resolve) => resolve({ data: [], error: null }))
            }));

            const result = await getAttendance('s1', 'c1', '2024-01-01');
            expect(result.exists).toBe(false);
        });
    });
});
