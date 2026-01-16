# 🚀 Quick Start Guide — Unified Backend

## 1. Start Server
```bash
cd backend
node server.js
```

Expected: 
```
🚀 Server running on port 5000
✅ MongoDB connected at server start
```

## 2. Create Your First Applicant (One Insert)

```bash
curl -X POST http://localhost:5000/api/v1/applicants \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "email": "john@example.com",
    "phone": "1234567890",
    "department": "Computer Science",
    "marks_10th": 95,
    "marks_12th": 92
  }'
```

Response includes `application_id` (example: `338643b1-9398-41b0-97d4-e5d70327cc9b`)

## 3. Verify Applicant Appears EVERYWHERE

### In Applicants List
```bash
curl http://localhost:5000/api/v1/applicants
```
✅ Shows your applicant

### In Dashboard
```bash
curl http://localhost:5000/api/dashboard/stats
```
✅ `totalApplicants: 1`  
✅ Shows in `recentApplicants`

### Update Evaluation Score
```bash
curl -X PATCH http://localhost:5000/api/v1/applicants/{application_id}/evaluation \
  -H "Content-Type: application/json" \
  -d '{
    "score": 85.5,
    "type": "ENTRANCE_EXAM"
  }'
```

## 4. Generate Merit List

```bash
curl -X POST http://localhost:5000/api/merit-list/generate
```

### View Merit List
```bash
curl http://localhost:5000/api/merit-list
```
✅ Applicant appears with rank & score

## 5. Run Seat Allocation

```bash
curl -X POST http://localhost:5000/api/allocation/run
```

### View Allocations
```bash
curl http://localhost:5000/api/allocation
```
✅ Applicant allocated to department  
✅ Dashboard updated automatically

## 6. Upload & Verify Documents

```bash
curl -X POST http://localhost:5000/api/documents/upload/{application_id} \
  -H "Content-Type: application/json" \
  -d '{
    "document_type": "Birth Certificate",
    "file_name": "birth_cert.pdf",
    "file_path": "/uploads/birth_cert.pdf",
    "mime_type": "application/pdf",
    "file_size": 256000
  }'
```

### Verify Document
```bash
curl -X PATCH http://localhost:5000/api/documents/{document_id}/verify \
  -H "Content-Type: application/json" \
  -d '{"status": "VERIFIED"}'
```

## 7. Check Final Dashboard

```bash
curl http://localhost:5000/api/dashboard/stats
```

Expected output:
```json
{
  "summary": {
    "totalApplicants": 1,
    "submittedApps": 1,
    "allocatedApps": 1,
    "pendingDocs": 0,
    "totalCapacity": 360,
    "occupiedSeats": 1,
    "availableSeats": 359
  },
  "recentApplicants": [{
    "id": "338643b1-9398-41b0-97d4-e5d70327cc9b",
    "name": "John Doe",
    "email": "john@example.com",
    "department": "Computer Science",
    "status": "ALLOCATED"
  }]
}
```

---

## ✅ Test Complete Flow

```bash
cd backend
node test_unified.js
```

This tests:
1. Create application
2. Verify in applicants list
3. Check dashboard
4. Update evaluation
5. Generate merit list
6. Verify in merit list
7. Run allocation
8. Verify allocations
9. Final dashboard check

**Expected Result:** All ✅ checks pass = ZERO DESYNC

---

## 🔍 Key Points

| Operation | Appears in |
|-----------|-----------|
| Create Application | Dashboard, Applicants List |
| Generate Merit | Merit List, Dashboard (count) |
| Run Allocation | Allocations, Dashboard, Applicants (status updated) |
| Verify Document | Documents, Applicant (doc_status) |

**All from ONE database insert. No manual sync.** 🎯

---

## 📊 API Response Examples

### GET /api/v1/applicants
```json
[
  {
    "application_id": "338643b1-9398-41b0-97d4-e5d70327cc9b",
    "first_name": "John",
    "last_name": "Doe",
    "email": "john@example.com",
    "department": "Computer Science",
    "application_status": "ALLOCATED",
    "doc_status": "VERIFIED",
    "evaluation_score": 85.5,
    "created_at": "2026-01-14T10:30:00Z"
  }
]
```

### GET /api/merit-list
```json
[
  {
    "application_id": "338643b1-9398-41b0-97d4-e5d70327cc9b",
    "rank": 1,
    "total_score": 85.5,
    "applicantName": "John Doe",
    "email": "john@example.com",
    "department": "Computer Science"
  }
]
```

### GET /api/allocation
```json
[
  {
    "application_id": "338643b1-9398-41b0-97d4-e5d70327cc9b",
    "department": "Computer Science",
    "allocation_status": "ALLOCATED",
    "allocation_rank": 1,
    "applicantName": "John Doe",
    "email": "john@example.com"
  }
]
```

---

## 🛠️ Troubleshooting

### Server won't start
```bash
Get-Process node | Stop-Process -Force  # Kill existing processes
node server.js
```

### MongoDB connection error
- Check `.env` file has `MONGO_URI` set
- Verify cluster is accessible from your IP
- Check credentials in connection string

### Application not appearing everywhere
- Always use the same `application_id`
- Check MongoDB is actually running
- Restart server: `Ctrl+C` then `node server.js`

---

**That's it! One insert, system-wide visibility. No sync hacks. No duplicates. Pure backend-driven system.** ✨
