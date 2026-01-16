# 🏛️ Pacific University Admission Management System

A comprehensive, full-stack web application for managing the university admission lifecycle. This system handles everything from student applications and document verification to merit list generation and seat allocation.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D14.0.0-green)
![MongoDB](https://img.shields.io/badge/mongodb-compatible-green)

---

## 🚀 Features

-   **Student Portal**:
    -   Secure Application Submission
    -   Document Upload & Status Tracking
    -   Real-time Entrance Score Views
    -   Digital Seat Allocation Acceptance

-   **Admin Dashboard**:
    -   **Live Command Center**: Real-time stats on applications, seats, and verification.
    -   **Applicant Management**: Filter, sort, and view detailed applicant profiles.
    -   **Document Verification**: Streamlined interface to approve/reject documents.
    -   **Merit Engine**: Automated weighted calculation (Entrance 60% + Boards 30% + Age Bonus).
    -   **Seat Allocation**: Intelligent allocation algorithm respecting department capacities.
    -   **Reporting**: Exportable merit lists and analytics.

---

## 🛠️ Tech Stack

-   **Frontend**: HTML5, Vanilla JavaScript, CSS3 (Pacific Design System), Lucide Icons, Chart.js
-   **Backend**: Node.js, Express.js
-   **Database**: MongoDB (Atlas/Local) or SQLite (Legacy support)
-   **Real-time**: Socket.io for live notifications
-   **Files**: Multer for document storage

---

## 📂 Project Structure

```bash
/
├── backend/            # Express.js Server & Controllers
├── frontend/           # HTML/CSS/JS Client Files
├── database/           # Database scripts & dumps
├── docs/               # Documentation
└── .env.example        # Environment Configuration
```

---

## ⚙️ Setup & Installation

### 1. Prerequisites
-   Node.js (v14+)
-   MongoDB (Local or Atlas Connection String)

### 2. Installation

Clone the repository and install backend dependencies:

```bash
git clone https://github.com/Simply-Coder-start/University-Admission-Management.git
cd University-Admission-Management

# Install Backend Dependencies
cd backend
npm install
```

### 3. Environment Configuration

Create a `.env` file in the root directory (based on `.env.example`):

```env
# Server
PORT=5000

# Database (Choose Mongo)
DB_DRIVER=mongo
MONGO_URI=mongodb://localhost:27017/pacific_uni
# Or use Atlas URI
```

### 4. Running the Application

**Development Mode:**
Server runs on Port 5000 and serves the Frontend statically.

```bash
cd backend
npm start
```

**Access the App:**
Open [http://localhost:5000](http://localhost:5000)

---

## 🔌 API Endpoints Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **GET** | `/api/dashboard/stats` | Get live admin KPI stats |
| **POST** | `/api/applications/submit` | Submit new student application |
| **GET** | `/api/merit-list` | Retrieve generated merit list |
| **POST** | `/api/merit-list/generate` | Trigger merit calculation algo |
| **POST** | `/api/allocation/run` | Execute seat allocation engine |
| **GET** | `/api/documents/:appId` | Fetch uploaded documents |

---

## 🛡️ Security & Best Practices

-   **Environment Variables**: All sensitive keys are stored in `.env`.
-   **Input Validation**: Strict type checking on backend controllers.
-   **CORS**: Configured for secure cross-origin requests.
-   **Architecture**: MVC Pattern for backend logic.

---

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.
