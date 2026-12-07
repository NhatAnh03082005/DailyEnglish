export function createPracticeCatalog(mock) {
  const practiceTests = {
    toeic: [
      { title:'ETS TOEIC 2024 · Test 06', group:'full', collection:'ets', questions:200, time:'120 phút', rating:4.9, status:'new', runner:'listening' },
      { title:'ETS TOEIC 2023 · Test 09', group:'full', collection:'ets', questions:200, time:'120 phút', rating:4.8, status:'done', result:'154/200 câu đúng', runner:'listening', saved:true },
      { title:'YBM TOEIC · Practice Test 02', group:'full', collection:'ybm', questions:200, time:'120 phút', rating:4.7, status:'progress', progress:'86/200 câu', runner:'listening' },
      { title:'TOEIC Part 5 · Business Travel', group:'part', part:'5', skill:'reading', collection:'ets', questions:30, time:'18 phút', rating:4.9, status:'done', result:'26/30 câu đúng', runner:'reading', saved:true },
      { title:'TOEIC Part 5 · Office Policy', group:'part', part:'5', skill:'reading', collection:'ybm', questions:25, time:'15 phút', rating:4.7, status:'new', runner:'reading' },
      { title:'TOEIC Part 5 · Recruitment', group:'part', part:'5', skill:'reading', collection:'ets', questions:30, time:'18 phút', rating:4.8, status:'progress', progress:'12/30 câu', runner:'reading' },
      { title:'TOEIC Part 3 · Conversations', group:'part', part:'3', skill:'listening', collection:'ets', questions:39, time:'28 phút', rating:4.8, status:'new', runner:'listening' },
      { title:'TOEIC Part 7 · Emails & Notices', group:'part', part:'7', skill:'reading', collection:'ybm', questions:54, time:'42 phút', rating:4.9, status:'done', result:'41/54 câu đúng', runner:'reading' },
      { title:'Mini Test · Office & Meeting', group:'mini', part:'5', skill:'reading', collection:'skills', questions:25, time:'20 phút', rating:4.8, status:'new', runner:'reading' },
      { title:'Mini Test · Photographs', group:'mini', part:'1', skill:'listening', collection:'skills', questions:10, time:'8 phút', rating:4.6, status:'done', result:'9/10 câu đúng', runner:'listening' },
      { title:'Mini Test · Short Talks', group:'mini', part:'4', skill:'listening', collection:'skills', questions:25, time:'22 phút', rating:4.7, status:'progress', progress:'10/25 câu', runner:'listening' },
      { title:'Mini Test · Reading Comprehension', group:'mini', part:'7', skill:'reading', collection:'skills', questions:50, time:'40 phút', rating:4.9, status:'new', runner:'reading' },
    ],
    ielts: [
      { title:'Cambridge IELTS 19 · Academic Test 3', group:'full', skill:'all', track:'academic', collection:'cambridge', questions:80, time:'2 giờ 40 phút', rating:4.9, status:'new', runner:'reading' },
      { title:'Cambridge IELTS 18 · Academic Test 2', group:'full', skill:'all', track:'academic', collection:'cambridge', questions:80, time:'2 giờ 40 phút', rating:4.8, status:'done', result:'Band 6.5', runner:'reading', saved:true },
      { title:'General Training · Full Test 7', group:'full', skill:'all', track:'general', collection:'general', questions:80, time:'2 giờ 40 phút', rating:4.7, status:'progress', progress:'32/80 câu', runner:'reading' },
      { title:'IELTS Listening · Test 04', group:'section', skill:'listening', collection:'cambridge', questions:40, time:'30 phút', rating:4.8, status:'progress', progress:'18/40 câu', runner:'listening' },
      { title:'Academic Reading · Urban Farming', group:'section', skill:'reading', track:'academic', collection:'cambridge', questions:40, time:'60 phút', rating:4.9, status:'done', result:'30/40 câu đúng · Band 6.5', runner:'reading', saved:true },
      { title:'Academic Reading · Climate Systems', group:'section', skill:'reading', track:'academic', collection:'skills', questions:40, time:'60 phút', rating:4.7, status:'new', runner:'reading' },
      { title:'General Reading · Workplace Notices', group:'section', skill:'reading', track:'general', collection:'general', questions:40, time:'60 phút', rating:4.6, status:'new', runner:'reading' },
      { title:'Mini Test · Matching Headings', group:'mini', skill:'reading', track:'academic', collection:'skills', questions:12, time:'18 phút', rating:4.9, status:'new', runner:'reading' },
      { title:'Mini Test · Map Labelling', group:'mini', skill:'listening', collection:'skills', questions:10, time:'12 phút', rating:4.8, status:'done', result:'8/10 câu đúng', runner:'listening' },
      { title:'Mini Test · True / False / Not Given', group:'mini', skill:'reading', track:'general', collection:'skills', questions:15, time:'20 phút', rating:4.7, status:'progress', progress:'7/15 câu', runner:'reading' },
    ],
  };

  if (mock) practiceTests.toeic.push(
    { title: 'TOEIC Part 1 · Office', group: 'part', part: '1', collection: 'skills', rating: 4.5, runner: 'listening' },
    { title: 'TOEIC Part 2 · Short Responses', group: 'part', part: '2', collection: 'skills', rating: 4.6, runner: 'listening' },
    { title: 'TOEIC Part 4 · Announcements', group: 'part', part: '4', collection: 'skills', rating: 4.6, runner: 'listening' },
    { title: 'TOEIC Part 6 · Workplace Notices', group: 'part', part: '6', collection: 'skills', rating: 4.6, runner: 'reading' },
  );

  if (mock) {
    for (let part = 1; part <= 7; part++) {
      if (practiceTests.toeic.some(test => test.group === 'mini' && test.part === String(part))) continue;
      const skill = part < 5 ? 'listening' : 'reading';
      practiceTests.toeic.push({ title: 'Mini Test TOEIC · Part ' + part, group: 'mini', part: String(part), skill, runner: skill, collection: 'skills', rating: 4.5 });
    }
  }

  return practiceTests;
}
