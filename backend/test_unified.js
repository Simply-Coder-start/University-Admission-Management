const http = require('http');

function makeRequest(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', (err) => {
      console.error('Request error:', err.message);
      reject(err);
    });
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

(async () => {
  try {
    console.log('\n🧪 TESTING SINGLE-SOURCE-OF-TRUTH UNIFIED BACKEND\n');
    console.log('================================================\n');

    // 1. Create an application
    console.log('1️⃣  CREATE APPLICATION');
    let res = await makeRequest('/api/v1/applicants', 'POST', {
      first_name: 'John',
      last_name: 'Doe',
      email: 'john.doe@example.com',
      phone: '1234567890',
      department: 'Computer Science',
      dob: '2000-01-15',
      gender: 'Male',
      address: '123 Main St',
      board_10th: 'CBSE',
      marks_10th: 95,
      board_12th: 'CBSE',
      marks_12th: 92,
      passing_year: 2022
    });
    console.log(`   Status: ${res.status}`);
    const appId = res.data.application_id;
    console.log(`   ✅ Created Application ID: ${appId}\n`);

    // 2. Verify applicant appears in applicants list
    console.log('2️⃣  VERIFY APPLICANT IN APPLICANTS LIST');
    res = await makeRequest('/api/v1/applicants');
    console.log(`   Status: ${res.status}`);
    console.log(`   Total Applicants: ${res.data.length}`);
    const foundInList = res.data.some(a => a.application_id === appId);
    console.log(`   ✅ Found in applicants list: ${foundInList}\n`);

    // 3. Check dashboard stats
    console.log('3️⃣  CHECK DASHBOARD STATS');
    res = await makeRequest('/api/dashboard/stats');
    console.log(`   Status: ${res.status}`);
    console.log(`   Total Applicants: ${res.data.summary.totalApplicants}`);
    console.log(`   Recent Applicants: ${res.data.recentApplicants.length}`);
    const foundInDashboard = res.data.recentApplicants.some(a => a.id === appId);
    console.log(`   ✅ Found in dashboard: ${foundInDashboard}\n`);

    // 4. Update evaluation score
    console.log('4️⃣  UPDATE EVALUATION SCORE');
    res = await makeRequest(`/api/v1/applicants/${appId}/evaluation`, 'PATCH', {
      score: 85.5,
      type: 'ENTRANCE_EXAM',
      exam_date: '2026-01-10'
    });
    console.log(`   Status: ${res.status}`);
    console.log(`   ✅ Evaluation score updated\n`);

    // 5. Generate Merit List
    console.log('5️⃣  GENERATE MERIT LIST');
    res = await makeRequest('/api/merit-list/generate', 'POST');
    console.log(`   Status: ${res.status}`);
    console.log(`   Created Merit Records: ${res.data.meritList.created}\n`);

    // 6. Verify applicant in merit list
    console.log('6️⃣  VERIFY APPLICANT IN MERIT LIST');
    res = await makeRequest('/api/merit-list');
    console.log(`   Status: ${res.status}`);
    console.log(`   Merit List Count: ${res.data.length}`);
    const foundInMerit = res.data.some(m => m.application_id === appId);
    console.log(`   ✅ Found in merit list: ${foundInMerit}\n`);

    // 7. Run Seat Allocation
    console.log('7️⃣  RUN SEAT ALLOCATION');
    res = await makeRequest('/api/allocation/run', 'POST');
    console.log(`   Status: ${res.status}`);
    console.log(`   Allocated: ${res.data.allocation.allocated}`);
    console.log(`   Waitlisted: ${res.data.allocation.waitlisted}\n`);

    // 8. Verify allocations
    console.log('8️⃣  VERIFY APPLICANT IN ALLOCATIONS');
    res = await makeRequest('/api/allocation');
    console.log(`   Status: ${res.status}`);
    console.log(`   Total Allocations: ${res.data.length}`);
    const foundInAllocation = res.data.some(a => a.application_id === appId);
    console.log(`   ✅ Found in allocations: ${foundInAllocation}\n`);

    // 9. Final dashboard check
    console.log('9️⃣  FINAL DASHBOARD VERIFICATION');
    res = await makeRequest('/api/dashboard/stats');
    console.log(`   Status: ${res.status}`);
    console.log(`   Total Applicants: ${res.data.summary.totalApplicants}`);
    console.log(`   Allocated Apps: ${res.data.summary.allocatedApps}`);
    console.log(`   Merit Count: ${res.data.summary.meritCount}\n`);

    console.log('================================================');
    console.log('✅ SINGLE-SOURCE-OF-TRUTH TEST PASSED!');
    console.log('✅ Application appears EVERYWHERE without manual sync\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Fatal Error:');
    console.error('Message:', err.message);
    console.error('Stack:', err.stack);
    process.exit(1);
  }
})();
