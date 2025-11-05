-- Create employee_tasks table for tracking completed employee tasks
CREATE TABLE public.employee_tasks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  task_type text NOT NULL CHECK (task_type = ANY (ARRAY['placement'::text, 'battery_replacement'::text, 'removal'::text, 'sold_placement'::text])),
  sign_id uuid NOT NULL,
  completed_at timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT employee_tasks_pkey PRIMARY KEY (id),
  CONSTRAINT employee_tasks_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.users(id),
  CONSTRAINT employee_tasks_sign_id_fkey FOREIGN KEY (sign_id) REFERENCES public.signs(id),
  CONSTRAINT unique_employee_task UNIQUE (employee_id, task_type, sign_id)
);

-- Create index for faster lookups
CREATE INDEX idx_employee_tasks_employee_task_type ON public.employee_tasks(employee_id, task_type);
CREATE INDEX idx_employee_tasks_sign_id ON public.employee_tasks(sign_id);

-- Add RLS (Row Level Security)
ALTER TABLE public.employee_tasks ENABLE ROW LEVEL SECURITY;

-- Create policy to allow employees to see their own tasks
CREATE POLICY "Employees can view own tasks" ON public.employee_tasks
  FOR SELECT USING (employee_id = auth.uid());

-- Create policy to allow employees to insert their own tasks
CREATE POLICY "Employees can insert own tasks" ON public.employee_tasks
  FOR INSERT WITH CHECK (employee_id = auth.uid());

-- Create policy to allow admins to view all tasks
CREATE POLICY "Admins can view all tasks" ON public.employee_tasks
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );