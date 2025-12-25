-- Enforce unique attendance records per student per class per day
ALTER TABLE attendance 
ADD CONSTRAINT attendance_school_class_date_student_key 
UNIQUE (school_id, class_id, date, student_id);
