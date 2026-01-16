# 🎓 University Admission Management System — Single-Source-of-Truth Backend

## Overview

This is a **production-grade admission management system** where every applicant automatically appears **EVERYWHERE** in the system from a single database insert. No manual syncs, no duplicate data, no page-specific copies.

**Core Principle:** One application record → automatically visible in Dashboard, Applicants List, Merit List, Seat Allocation, and Document Verification.

---

## ✨ System Architecture

### Single Source of Truth (MongoDB Collections)

```
📊 applications (Root Entity)
├─ Stores all applicant information
├─ Single application_id per student
├─ Linked from all other collections

📋 merit_list
├─ Generated from applications (score-based ranking)
├─ Uses application_id to link to applicants

🪑 seat_allocations
├─ Generated from merit_list (capacity-aware)
├─ Uses application_id to link applicants to seats

📄 student_documents
├─ Document submissions per applicant
├─ Keyed by application_id

🏢 department_seats
├─ Department capacity tracking
├─ Updated during allocation process

⚙️ system_settings & system_audit_logs
├─ Admin configuration
├─ Audit trail for all changes
```

---

## 🚀 How It Works

### 1. **CREATE APPLICATION** (One Insert, System-Wide Visibility)

```bash
POST /api/v1/applicants
{
  "first_name": "John",
  "last_name": "Doe",
  "email": "john@example.com",
  "phone": "1234567890",
  "department": "Computer Science",
  "marks_10th": 95,
  "marks_12th": 92
}
```

**Result:**
- ✅ 1 Application created with unique `application_id`
- ✅ **Immediately visible in:**
  - Dashboard (`GET /api/dashboard/stats` → `recentApplicants`)
  - Applicants List (`GET /api/v1/applicants`)
  - All aggregated counts (`totalApplicants`)

### 2. **GENERATE MERIT LIST** (Rank by Scores)

```bash
POST /api/merit-list/generate
```

**What Happens:**
- Reads ALL applications with evaluation scores
- Ranks them by score (highest first)
- Creates merit_list records with same application_id
- Applicant **automatically appears in:**
  - Merit List (`GET /api/merit-list`)
  - Merit endpoints still reference original applicant details

### 3. **RUN SEAT ALLOCATION** (Distribute Seats)

```bash
POST /api/allocation/run
```

**What Happens:**
- Reads merit_list (ranked applicants)
- Allocates seats based on department capacity
- Creates seat_allocations with application_id
- Updates applicant status to "ALLOCATED" or "WAITLISTED"
- Applicant **automatically appears in:**
  - Allocations (`GET /api/allocation`)
  - Dashboard shows updated allocation counts
  - Original applicant record also updated

### 4. **UPLOAD & VERIFY DOCUMENTS**

```bash
POST /api/documents/upload/:applicationId
PATCH /api/documents/:documentId/verify
```

**What Happens:**
- Documents linked to applicant via application_id
- Updates applicant's doc_status
- Appears in Document Verification Dashboard (`GET /api/documents/dashboard`)

---

## 🔄 Data Flow Guarantee

```
┌─────────────────────────────────────────────────────────┐
│ STUDENT APPLIES (ONE INSERT)                            │
├─────────────────────────────────────────────────────────┤
│                                                          │
│ Application created with application_id = UUID          │
│                                                          │
└──┬──────────────────────────────────────────────────────┘
   │
   ├─────► Dashboard reads applications collection
   │       └─ Shows applicant in recent_applicants
   │       └─ Increments totalApplicants counter
   │
   ├─────► Applicants list reads applications collection
   │       └─ Shows applicant in full list
   │       └─ Can filter by status/department
   │
   ├─────► Merit Generation reads applications collection
   │       └─ Ranks by evaluation_score
   │       └─ Creates merit_list with same application_id
   │
   ├─────► Seat Allocation reads merit_list
   │       └─ Uses application_id to find applicant details
   │       └─ Updates applicant.application_status
   │       └─ Creates seat_allocations with application_id
   │
   └─────► Document Verification reads student_documents
           └─ Linked by application_id
           └─ Updates applicant.doc_status
```

---

## 📊 API Endpoints (Single Source)

### Dashboard
```
GET  /api/dashboard/stats       → Aggregated counts + recent applicants
GET  /api/dashboard/kpis        → KPI cards (total, allocated, pending)
GET  /api/dashboard/activity    → Activity log
```

### Applications (CRUD)
```
GET  /api/v1/applicants                    → All applicants
GET  /api/v1/applicants/:id                → Single applicant details
POST /api/v1/applicants                    → Create application
PATCH /api/v1/applicants/:id/status        → Update application status
PATCH /api/v1/applicants/:id/evaluation    → Update evaluation score
```

### Merit List (Generated from Applications)
```
POST /api/merit-list/generate              → Generate merit ranking
GET  /api/merit-list                       → Ranked applicants
GET  /api/merit-list/:applicationId        → Applicant's merit rank
```

### Seat Allocation (Generated from Merit List)
```
POST /api/allocation/run                   → Run allocation algorithm
GET  /api/allocation                       → All allocations
GET  /api/allocation/:applicationId        → Applicant's allocation
GET  /api/allocation/department/:dept      → Department allocations
```

### Documents
```
GET  /api/documents/types                          → Document types
POST /api/documents/upload/:applicationId          → Upload document
GET  /api/documents/:applicationId                 → Applicant's documents
PATCH /api/documents/:documentId/verify            → Verify document
GET  /api/documents/dashboard                      → Verification stats
```

---

## 🚫 Zero Tolerance for Desync

### ✅ What CANNOT Happen

- ❌ Applicant shows in Merit List but not in Applicants
- ❌ Dashboard count ≠ actual applicants in database
- ❌ Applicant allocated but not in dashboard
- ❌ Document status != applicant doc_status

### ✅ Why It's Impossible

All data reads come from **the same MongoDB collections**:
- Dashboard aggregates from `applications` directly
- Merit list maintains application_id reference
- Allocations maintain application_id reference
- Documents link via application_id
- **No page stores its own copy**

---

## 🧪 Testing the System

### Quick Test: Complete Flow
```bash
cd backend
node test_unified.js
```

**Output shows:**
- ✅ Application created
- ✅ Appears in applicants list
- ✅ Appears in dashboard
- ✅ Appears in merit list
- ✅ Appears in allocations
- ✅ NO manual refresh needed

---

## 🏗️ Service Architecture

### Models (Database Schema)
```
models/
├─ Application.js          → Main applicant record
├─ MeritList.js            → Ranked list
├─ SeatAllocation.js       → Allocated seats
├─ StudentDocument.js      → Documents
└─ DepartmentSeats.js      → Capacity tracking
```

### Services (Business Logic)
```
services/
├─ applicationService.js   → CRUD for applicants
├─ meritService.js         → Generate + manage merit list
├─ allocationService.js    → Run allocation algorithm
├─ documentService.js      → Document management
├─ dashboardService.js     → Aggregated analytics
└─ settingsService.js      → Admin settings
```

### Controllers (API Layer)
```
controllers/
├─ applicantControllerMongo.js      → POST/GET /applicants
├─ meritListControllerMongo.js      → POST/GET /merit-list
├─ allocationControllerMongo.js     → POST/GET /allocation
├─ studentDocumentsControllerMongo.js → POST/GET /documents
└─ dashboardControllerMongo.js      → GET /dashboard/*
```

---

## 🔐 Database: MongoDB

All data lives in **mongodb+srv://cluster** (MongoDB Atlas)

### Collections
```javascript
pacific_uni.applications          // Root entity
pacific_uni.merit_list            // Derived via application_id
pacific_uni.seat_allocations      // Derived via application_id
pacific_uni.student_documents     // Linked via application_id
pacific_uni.department_seats      // Reference data
pacific_uni.system_settings       // Admin config
pacific_uni.system_audit_logs     // Change tracking
```

### Indexes (For Performance)
```
applications:
  - application_id (unique)
  - application_status (query filter)
  - department (aggregation)
  - created_at (sorting)

merit_list:
  - application_id (unique)
  - rank (sorting)

seat_allocations:
  - application_id (unique)
  - department + allocation_status (join)

student_documents:
  - application_id (link)
  - status (filter)
```

---

## 🚀 How to Use

### 1. **Start Server**
```bash
cd backend
npm install
node server.js
```

Expected output:
```
🚀 Server running on port 5000
✅ MongoDB connected at server start
```

### 2. **Create an Applicant**
```bash
curl -X POST http://localhost:5000/api/v1/applicants \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "Alice",
    "last_name": "Smith",
    "email": "alice@example.com",
    "department": "Mechanical Engineering",
    "marks_10th": 88,
    "marks_12th": 90
  }'
```

### 3. **Check Dashboard (Applicant Appears Automatically)**
```bash
curl http://localhost:5000/api/dashboard/stats
```
Output includes: `{"summary": {"totalApplicants": 1, ...}}`

### 4. **Update Evaluation Score**
```bash
curl -X PATCH http://localhost:5000/api/v1/applicants/{application_id}/evaluation \
  -H "Content-Type: application/json" \
  -d '{"score": 85.5, "type": "ENTRANCE_EXAM"}'
```

### 5. **Generate Merit List**
```bash
curl -X POST http://localhost:5000/api/merit-list/generate
```
Applicant **automatically ranked**

### 6. **Run Allocation**
```bash
curl -X POST http://localhost:5000/api/allocation/run
```
Applicant **automatically allocated or waitlisted**

### 7. **Verify Everywhere**
```bash
# All these show the SAME applicant:
curl http://localhost:5000/api/v1/applicants
curl http://localhost:5000/api/merit-list
curl http://localhost:5000/api/allocation
curl http://localhost:5000/api/dashboard/stats
```

---

## 🎯 Key Features

✅ **Single Insert, System-Wide Visibility** — No syncing, no refresh hacks  
✅ **Consistent IDs** — One application_id used everywhere  
✅ **Derived Data** — Merit & Allocations generated from source  
✅ **Atomic Updates** — Status changes propagate automatically  
✅ **Aggregated Analytics** — Dashboard reads raw collections  
✅ **Audit Trail** — All changes logged  
✅ **Production Ready** — Indexed, validated, error-handled  

---

## 📋 Configuration

### .env File
```env
DB_DRIVER=mongo
MONGO_URI=mongodb+srv://user:pass@cluster0.mongodb.net/pacific_uni?retryWrites=true&w=majority
```

### Server Port
Default: `5000`

### Database
- **Name:** pacific_uni
- **Type:** MongoDB (Atlas)
- **Credentials:** Configured in .env

---

## ⚠️ Error Handling

All endpoints return clear error messages:

```json
{
  "error": "Failed to create application",
  "status": 500
}
```

Server logs errors to console with timestamps for debugging.

---

## 📈 Scalability

- **MongoDB Indexing:** Fast queries even with 100k+ applicants
- **Stateless Services:** Can scale horizontally
- **Batch Operations:** Generation & allocation run in batches
- **Connection Pooling:** Reuses DB connections

---

##  🎓 Example: Complete Admission Cycle

```
Day 1: 
- Student applies → Application created → Dashboard shows "1 applicant"

Day 15:
- Admin generates merit list → Applicant ranked #3 → Merit page shows it
- Admin verifies documents → doc_status updated → Verification shows "Verified"

Day 20:
- Admin runs allocation → Applicant allocated → Dashboard shows "1 allocated"
- Applicant appears in both Allocation AND Dashboard automatically
- NO PAGE REFRESH NEEDED—all reads from same backend

Day 25:
- Admin checks status → Dashboard is consistent with Applicants, Merit, Allocation
- ZERO DESYNC POSSIBLE
```

---

## 📞 Support

For issues or questions, refer to the logs:
```bash
node server.js 2>&1 | grep "ERROR\|❌"
```

---

**Built for Production. Single Source of Truth. Always Synchronized.** ✨
