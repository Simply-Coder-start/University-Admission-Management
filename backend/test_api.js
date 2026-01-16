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
        resolve({ status: res.statusCode, data: data });
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

(async () => {
  try {
    console.log('\n📍 Testing System Settings API with MongoDB...\n');

    // Test 1: GET system settings
    console.log('1️⃣  GET /api/admin/system-settings');
    let res = await makeRequest('/api/admin/system-settings');
    console.log(`   Status: ${res.status}`);
    console.log(`   Response: ${res.data}\n`);

    // Test 2: Update settings
    console.log('2️⃣  PATCH /api/admin/system-settings');
    res = await makeRequest('/api/admin/system-settings', 'PATCH', {
      enable_email_notifications: true,
      auto_doc_verification: false
    });
    console.log(`   Status: ${res.status}`);
    console.log(`   Response: ${res.data}\n`);

    // Test 3: Update timeline
    console.log('3️⃣  PUT /api/admin/timeline');
    res = await makeRequest('/api/admin/timeline', 'PUT', {
      start: '2026-01-20',
      end: '2026-02-10',
      merit: '2026-02-15',
      allocation: '2026-02-20'
    });
    console.log(`   Status: ${res.status}`);
    console.log(`   Response: ${res.data}\n`);

    console.log('✅ All API tests completed!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
})();
