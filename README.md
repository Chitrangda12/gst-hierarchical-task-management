# GST-Enabled Hierarchical Task Management System

A MERN stack task management platform designed for organisations to manage employees, reporting hierarchies, task assignments, deadlines, and team progress through a central workspace.

## Project Overview

The application follows a hierarchical organisational structure where administrators manage the workspace, managers and team leads supervise their reporting teams, and employees work on assigned tasks.

The system aims to provide secure, role-based task management with company-level data isolation and progress tracking.

## Features

- User authentication and protected routes
- Role-based access for Admin, Manager, Team Lead, and Employee
- Company workspace management
- Employee management and reporting hierarchy
- Task creation, assignment, and reassignment
- Task priority and due-date management
- Task status updates and completion tracking
- Task activity history and comments
- Dashboard with task and team progress summaries
- Company-scoped data access and backend permission checks
- GSTIN format validation and GST onboarding flow
- Responsive React interface

## Technology Stack

**Frontend**
- React.js
- Vite
- JavaScript
- CSS

**Backend**
- Node.js
- Express.js
- REST APIs

**Database**
- MongoDB
- Mongoose

**Tools**
- Git and GitHub
- npm

## Application Architecture

The application is organised into two main components:

- `frontend/` – React user interface, pages, components, authentication state, and API integration.
- `backend/` – Express server, routes, controllers, middleware, database models, validation, services, and seed scripts.

The frontend communicates with the backend through REST APIs. The backend handles authentication, validation, business logic, database operations, and access control.

## User Roles

| Role | Responsibilities |
|---|---|
| Admin | Manage company workspace, employees, hierarchy, and company tasks |
| Manager | Create and assign tasks within authorised team scope |
| Team Lead | Assign and monitor work for direct reports |
| Employee | View assigned tasks, update status, and submit work |

## Local Setup

### Prerequisites

- Node.js and npm
- MongoDB database or MongoDB Atlas account
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Chitrangda12/gst-hierarchical-task-management.git
cd gst-hierarchical-task-management
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create a `.env` file in the backend directory using the required environment variables listed in the backend configuration or `.env.example`.

Configure your MongoDB connection and authentication settings locally. Never commit actual credentials or secrets.

Start the backend:

```bash
npm run dev
```

### 3. Configure the frontend

Open a new terminal:

```bash
cd frontend
npm install
```

Configure the frontend API URL using the environment variable expected by the application.

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Demo Accounts

Demo accounts are created using the backend seed script for local testing.

| Role | Email |
|---|---|
| Admin | admin@demo.test |
| Manager | manager@demo.test |
| Team Lead | lead@demo.test |
| Employee | employee@demo.test |
| Employee | employee2@demo.test |

**Demo password:** `Demo@12345`

Use these accounts only in the local demo environment. Do not reuse demo credentials in production.

## GST Integration Status

The application includes GSTIN format validation and the GST onboarding/integration structure.

**Live GST taxpayer data retrieval remains pending confirmation of an authorised API/GSP integration route and access credentials.**

The application does not claim successful live GST verification through mock data, manual copy-paste, or CAPTCHA bypass. The live lookup requirement must be completed and validated using an authorised integration.

## Testing

Refer to [`TEST_REPORT.md`](./TEST_REPORT.md) for the current test coverage, observed results, and known limitations.

## Security Notes

- Database credentials and API secrets must remain in environment variables.
- Do not commit `.env` files or production credentials.
- Protected operations require backend authentication and authorisation.
- Company data must remain scoped to the authenticated workspace.
- Demo data is intended for testing, not production use.

## Repository

[GitHub – GST Hierarchical Task Management](https://github.com/Chitrangda12/gst-hierarchical-task-management)
