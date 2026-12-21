# GST-Enabled Hierarchical Task Management System

A MERN stack application for managing employees, organisational hierarchies, task assignments, deadlines, and team progress through a centralised workspace.

## Features
- Role-based authentication (Admin, Manager, Team Lead, Employee)
- Employee management and reporting hierarchy
- Task creation, assignment, reassignment, and tracking
- Priorities, deadlines, and activity history
- Role-specific dashboards and team progress
- Calendar view and CSV task export
- Backend permission checks and company-level data isolation
- GSTIN validation and onboarding workflow

## Tech Stack
- **Frontend:** React.js, Vite, JavaScript, CSS
- **Backend:** Node.js, Express.js, REST APIs
- **Database:** MongoDB, Mongoose
- **Tools:** Git, GitHub, npm

## Setup

```bash
git clone https://github.com/Chitrangda12/gst-hierarchical-task-management.git
cd gst-hierarchical-task-management
```

**Backend**
```bash
cd backend
npm install
npm run dev
```

**Frontend** (new terminal)
```bash
cd frontend
npm install
npm run dev
```

Configure MongoDB and authentication secrets in `backend/.env` before starting.

## Demo Accounts
Admin: `admin@demo.test`  
Manager: `manager@demo.test`  
Team Lead: `lead@demo.test`  
Employee: `employee@demo.test`  

Password: `Demo@12345`

## GST Integration
GSTIN validation and onboarding workflow are implemented. Live taxpayer verification requires an authorised GST API/GSP provider and access credentials.

## Testing
See [`TEST_REPORT.md`](./TEST_REPORT.md) for test results and known limitations.
