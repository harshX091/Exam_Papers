const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pdfRoot = path.join(root, 'pdfs');
const dataDir = path.join(root, 'data');

if (!fs.existsSync(pdfRoot)) {
  console.error('pdfs folder not found:', pdfRoot);
  process.exit(1);
}
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

function walk(dir) {
  const out = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, d.name);
    if (d.isDirectory()) out.push(...walk(full));
    else if (d.isFile() && /\.pdf$/i.test(d.name)) out.push(full);
  }
  return out;
}

function normalizeSem(seg) {
  if (!seg) return 'sem_unknown';
  const m = seg.match(/sem[\s._-]*?(\d+)/i);
  if (m) return `sem_${m[1]}`.toLowerCase();
  return `sem_${seg.replace(/\s+/g, '_').toLowerCase()}`;
}

function normalizeUnit(seg) {
  if (!seg) return null;
  const m = seg.match(/^(?:Unit|U)[\s._-]*?(\d+)/i);
  if (m) return parseInt(m[1], 10);
  return null;
}

function cleanTitle(name) {
  return name
    .replace(/\.(pdf)$/i, '')
    .replace(/_+/g, ' ') // Only remove underscores, keep hyphens
    .replace(/(?<!\d)\.+(?!\d)/g, ' ') // remove dots NOT between digits
    .replace(/\s+/g, ' ')
    .trim();
}

function readSidecar(pdfFull) {
  const j = pdfFull + '.json';
  if (!fs.existsSync(j)) return null;
  try { return JSON.parse(fs.readFileSync(j, 'utf8')); } catch { return null; }
}

function extractYear(filename) {
  const m = String(filename || '').match(/(?:^|[^0-9])((?:19|20)\d{2})(?:[^0-9]|$)/);
  return m ? Number(m[1]) : null;
}

function extractCourseCodeFromName(text, semNum) {
  const s = String(text || '');
  if (!Number.isNaN(semNum) && semNum >= 1) {
    const semPattern = new RegExp(`(?:^|[_\\-\\s.])((?:OJT|RP)${semNum}[A-Z0-9]{0,3}|${semNum}\\d{2}(?:AIKS|[A-E])?)(?=$|[_\\-\\s.])`, 'i');
    const m = s.match(semPattern);
    if (m) return m[1].toUpperCase();
  }
  const fullCodeMatch = s.match(/SC2\d[A-Z]+(\d{3}(?:AIKS|[A-E])?)/i);
  if (fullCodeMatch) return fullCodeMatch[1].toUpperCase();
  return null;
}

function formatPaperLabel(courseCode, courseType, unitType, subject, semNum) {
  const subjUpper = String(subject || '').toUpperCase();
  const isGenWrapper = (unitType && ['SEC', 'IKS', 'VAC'].includes(unitType.toUpperCase())) ||
                       ['SEC', 'IKS', 'VAC'].includes(subjUpper);
  const baseTag = isGenWrapper ? (unitType || subjUpper) : (courseType || '');

  if (!courseCode) {
    if (isGenWrapper && courseType) return `${courseType} • ${unitType || subjUpper}`;
    return baseTag;
  }

  let roleLabel = baseTag;
  if (/^\d01AIKS$/i.test(courseCode)) {
    roleLabel = 'Major 2 / IKS';
  } else if (/^\d01A$/i.test(courseCode)) {
    roleLabel = 'Major 2';
  } else if (/^\d01$/i.test(courseCode)) {
    roleLabel = (!Number.isNaN(semNum) && semNum >= 3) ? 'Major 1' : 'Major';
  } else if (/^\d01([B-E])$/i.test(courseCode)) {
    const letter = courseCode.slice(3).toUpperCase();
    roleLabel = `Major (${letter})`;
  } else if (/^\d02/i.test(courseCode)) {
    roleLabel = 'Minor';
  } else if (/^\d03/i.test(courseCode) && !subjUpper.includes('CHEMISTRY')) {
    roleLabel = 'Multi';
  } else if (/^\d04/i.test(courseCode) || subjUpper.includes('ENGLISH')) {
    roleLabel = 'AEC';
  } else if (/^\d07$/i.test(courseCode)) {
    roleLabel = 'Internship';
  }

  if (isGenWrapper && courseType && courseType.toLowerCase() !== 'general') {
    return `${courseType} • ${courseCode} (${unitType || subjUpper})`;
  }
  return roleLabel ? `${courseCode} (${roleLabel})` : courseCode;
}

function parseSyllabusGroup({ semKey, subject, courseType, unitType, category, unitName, filename, side }) {
  const semNum = parseInt(String(semKey || '').replace(/\D/g, ''), 10);
  const catLower = String(category || '').toLowerCase();

  let courseCode = (side && side.courseCode) ? String(side.courseCode).toUpperCase() : null;
  let unitNum = 0;
  let unitLabel = '';

  const rawUnit = String(unitName || '').trim();
  if (rawUnit) {
    // 1. New uniform folder format: "501A - Unit 2" or "501AIKS - General"
    const codeUnitMatch = rawUnit.match(/^((?:OJT|RP)\d[A-Z0-9]{0,3}|\d{3}[A-Z0-9]{0,5})\s*-\s*(.+)$/i);
    if (codeUnitMatch) {
      courseCode = courseCode || codeUnitMatch[1].toUpperCase();
      const rest = codeUnitMatch[2].trim();
      const uMatch = rest.match(/^Unit\s*(\d+)(?:\s+(.*))?$/i);
      if (uMatch) {
        unitNum = parseInt(uMatch[1], 10);
        unitLabel = rest;
      } else if (/^General$/i.test(rest)) {
        unitNum = 99;
        unitLabel = 'Full Subject / Practical / Reference';
      } else {
        unitLabel = rest;
      }
    } else {
      // 2. Legacy folder formats: "Major 1 - Unit 2 Thermodynamics", "Major 1", "Unit 1", or custom topic
      const majorMatch = rawUnit.match(/^Major\s*(1|2)(?:\s*-\s*(.+))?$/i);
      if (majorMatch) {
        const paperIdx = majorMatch[1];
        if (!courseCode && !Number.isNaN(semNum)) {
          courseCode = paperIdx === '2' ? `${semNum}01A` : `${semNum}01`;
        }
        const rest = (majorMatch[2] || '').trim();
        if (!rest) {
          unitNum = 99;
          unitLabel = 'Full Subject / Practical / Reference';
        } else {
          const uMatch = rest.match(/^Unit\s*(\d+)(?:\s+(.*))?$/i);
          if (uMatch) {
            unitNum = parseInt(uMatch[1], 10);
            unitLabel = rest;
          } else {
            unitLabel = rest;
          }
        }
      } else {
        const uMatch = rawUnit.match(/^Unit\s*(\d+)(?:\s+(.*))?$/i);
        if (uMatch) {
          unitNum = parseInt(uMatch[1], 10);
          unitLabel = rawUnit;
        } else if (/^General$/i.test(rawUnit)) {
          unitNum = 99;
          unitLabel = 'Full Subject / Practical / Reference';
        } else {
          unitLabel = rawUnit;
        }
      }
    }
  }

  // Fallback: detect Course Code from filename (Syllabus / coded notes)
  if (!courseCode) {
    courseCode = extractCourseCodeFromName(filename, semNum);
  }

  // Legacy fallback for Notes/Syllabus where Course Code wasn't in folder or filename (except combined Major Syllabus)
  if (!courseCode && !Number.isNaN(semNum)) {
    const subjUpper = String(subject || '').toUpperCase();
    const ctLower = String(courseType || '').toLowerCase();
    const utUpper = String(unitType || '').toUpperCase();

    if (utUpper === 'SEC' || subjUpper === 'SEC') courseCode = `${semNum}06`;
    else if (utUpper === 'IKS' || subjUpper === 'IKS') courseCode = `${semNum}05`;
    else if (utUpper === 'VAC' || subjUpper === 'VAC') courseCode = `${semNum}05`;
    else if (subjUpper.includes('ENGLISH')) courseCode = `${semNum}04`;
    else if (ctLower === 'minor') courseCode = `${semNum}02`;
    else if (ctLower === 'multi') courseCode = `${semNum}03`;
    else if (ctLower === 'internship') courseCode = '607';
    else if (ctLower === 'major' && catLower === 'notes') courseCode = `${semNum}01`;
  }

  const paperLabel = formatPaperLabel(courseCode, courseType, unitType, subject, semNum);
  let displayTitle = '';
  if (catLower === 'syllabus') {
    displayTitle = paperLabel ? `${paperLabel} — Syllabus` : 'Syllabus';
  } else if (catLower === 'notes') {
    if (unitLabel) {
      displayTitle = paperLabel ? `${paperLabel} — ${unitLabel}` : unitLabel;
    } else {
      displayTitle = paperLabel ? `${paperLabel} — Notes` : 'Notes';
    }
  } else {
    displayTitle = paperLabel ? `${paperLabel} — ${category}` : category;
  }

  return {
    courseCode: courseCode || null,
    unitNum,
    displayTitle,
    sortOrder: catLower === 'syllabus' ? -1 : (unitNum || 50)
  };
}

const files = walk(pdfRoot);
const globalSearchIndex = [];

function addToGlobalIndex(entry, type, semKey, subject) {
  globalSearchIndex.push({
    title: entry.title,
    subject: subject,
    type: type,
    semester: semKey.replace('sem_', 'Semester '),
    file: entry.file
  });
}

function generateSyllabus() {
  console.log('--- Generating Syllabus Data ---');
  const syllabusData = {}; // { semKey: { subjectName: { unitKey: { category, unitName, courseType, unitType, materials: [] } } } }

  files.forEach(full => {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const parts = rel.split('/');

    const semIndex = parts.findIndex(p => /^sem/i.test(p));
    if (semIndex === -1 || !parts[semIndex + 1]) return;

    const semKey = normalizeSem(parts[semIndex]);
    const subject = parts[semIndex + 1].replace(/_/g, ' ');

    // Path structure: pdfs/{Semester}/{Subject}/{CourseType}/[{UnitType}]/{Category}/[{UnitName}]/filename.pdf
    const courseType = parts[semIndex + 2];
    if (!courseType || courseType.toLowerCase() === 'papers') return; // Skip papers mode

    let unitType = null;
    let category = null;
    let unitName = null;

    let currentIndex = semIndex + 3;

    // Check if next folder is SEC or IKS
    if (parts[currentIndex] && (parts[currentIndex].toUpperCase() === 'SEC' || parts[currentIndex].toUpperCase() === 'IKS' || parts[currentIndex].toUpperCase() === 'VAC')) {
      unitType = parts[currentIndex].toUpperCase();
      currentIndex++;
    }

    // Auto-assign unitType if the subject itself is a general subject (e.g. pdfs/Sem_4/Sec/Botany/...)
    const genSubjs = ['SEC', 'IKS', 'VAC'];
    if (!unitType && genSubjs.includes(subject.toUpperCase())) {
      unitType = subject.toUpperCase();
    }

    // Next folder must be Category (Syllabus, Notes, etc.)
    if (parts[currentIndex]) {
      category = parts[currentIndex];
      currentIndex++;

      // If there's another folder before the file, it's the UnitName
      if (parts[currentIndex] && !parts[currentIndex].toLowerCase().endsWith('.pdf')) {
        unitName = parts[currentIndex].replace(/_/g, ' ');
      }
    }

    // Ignore if not explicitly notes/syllabus or if logic fell apart
    if (!category || category.toLowerCase() === 'papers') return;

    const filename = path.basename(full);
    const titleGuess = cleanTitle(filename);
    const side = readSidecar(full);

    const baseTitle = (side && side.title) || titleGuess || filename;
    const parsedGroup = parseSyllabusGroup({
      semKey,
      subject,
      courseType,
      unitType,
      category,
      unitName,
      filename,
      side
    });

    const searchDisplayTitle = parsedGroup.displayTitle
      ? `${parsedGroup.displayTitle} — ${baseTitle}`
      : baseTitle;

    const entry = {
      title: baseTitle,
      file: rel.replace(/^\/+/, ''), // relative path
      description: (side && side.description) || '',
      size: fs.statSync(full).size
    };
    if (parsedGroup.courseCode) entry.courseCode = parsedGroup.courseCode;

    // Add specifically styled title to global search index
    addToGlobalIndex({ ...entry, title: searchDisplayTitle }, category || 'Notes', semKey, subject);

    if (!syllabusData[semKey]) syllabusData[semKey] = {};
    if (!syllabusData[semKey][subject]) syllabusData[semKey][subject] = {};

    // Create a unique key for grouping (separates different Course Codes & Units cleanly,
    // while merging legacy e.g. "Major 1 - Unit 1" and coded e.g. "601 - Unit 1" folders)
    const catStr = category || '';
    const ctStr = courseType || '';
    const utStr = unitType || 'REGULAR';
    const ccStr = parsedGroup.courseCode || 'ALL';
    const unitKey = `${ctStr}:::${utStr}:::${ccStr}:::${catStr}:::${parsedGroup.displayTitle}`;

    if (!syllabusData[semKey][subject][unitKey]) {
      syllabusData[semKey][subject][unitKey] = {
        courseType: courseType,
        courseCode: parsedGroup.courseCode,
        unitType: unitType,
        category: category,
        unitName: unitName,
        unitNum: parsedGroup.unitNum,
        sortOrder: parsedGroup.sortOrder,
        displayTitle: parsedGroup.displayTitle,
        materials: []
      };
    }

    syllabusData[semKey][subject][unitKey].materials.push(entry);
  });

  // Write output
  Object.keys(syllabusData).forEach(semKey => {
    const subjectsObj = syllabusData[semKey];

    const outputList = Object.keys(subjectsObj).map(subjName => {
      const unitsMap = subjectsObj[subjName];
      const unitsList = Object.keys(unitsMap).map(uKey => {
        const uData = unitsMap[uKey];
        const materials = uData.materials;
        materials.sort((a, b) => {
          const aLower = a.title.toLowerCase();
          const bLower = b.title.toLowerCase();
          if (aLower === 'syllabus' && bLower !== 'syllabus') return -1;
          if (bLower === 'syllabus' && aLower !== 'syllabus') return 1;
          const aHas = aLower.includes('syllabus');
          const bHas = bLower.includes('syllabus');
          if (aHas && !bHas) return -1;
          if (bHas && !aHas) return 1;
          return a.title.localeCompare(b.title);
        });

        return {
          unit: uData.unitNum || 0,
          category: '',
          title: uData.displayTitle,
          courseType: uData.courseType,
          courseCode: uData.courseCode || null,
          sortOrder: uData.sortOrder,
          materials: materials
        };
      });

      // Sort logic for grouped units: CourseType -> CourseCode -> Syllabus -> Unit 1..4 -> General
      unitsList.sort((a, b) => {
        const cA = a.courseType || '';
        const cB = b.courseType || '';
        if (cA !== cB) return cA.localeCompare(cB);

        const ccA = a.courseCode || '';
        const ccB = b.courseCode || '';
        if (ccA !== ccB) {
          if (!ccA) return -1;
          if (!ccB) return 1;
          return ccA.localeCompare(ccB, undefined, { numeric: true, sensitivity: 'base' });
        }

        if ((a.sortOrder ?? 50) !== (b.sortOrder ?? 50)) {
          return (a.sortOrder ?? 50) - (b.sortOrder ?? 50);
        }

        return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' });
      });

      // Remove internal sortOrder field before writing JSON
      unitsList.forEach(u => { delete u.sortOrder; });

      return {
        subject: subjName,
        units: unitsList
      };
    });

    outputList.sort((a, b) => a.subject.localeCompare(b.subject));

    const outPath = path.join(dataDir, `syllabus_${semKey}.json`);
    fs.writeFileSync(outPath, JSON.stringify(outputList, null, 2) + '\n', 'utf8');
    console.log(`Wrote ${outPath} with ${outputList.length} subjects`);
  });
}

function generatePapers() {
  console.log('--- Generating Exam Papers Data ---');
  const grouped = {};

  files.forEach(full => {
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const parts = rel.split('/');

    const semIndex = parts.findIndex(p => /^sem/i.test(p));
    if (semIndex === -1 || !parts[semIndex + 1]) return;

    const semKey = normalizeSem(parts[semIndex]);
    const subject = parts[semIndex + 1].replace(/_/g, ' ');

    // Path structure: pdfs/{Semester}/{Subject}/{CourseType}/[{UnitType}]/{Category}/[{UnitName}]/filename.pdf
    const courseType = parts[semIndex + 2];
    if (!courseType) return;
    
    // Fall back to old papers processing temporarily if they uploaded to root "Papers" somehow
    if (courseType.toLowerCase() === 'papers') {
        processLegacyPaper(full, rel, semKey, subject, grouped);
        return;
    }

    let unitType = null;
    let category = null;

    let currentIndex = semIndex + 3;

    if (parts[currentIndex] && (parts[currentIndex].toUpperCase() === 'SEC' || parts[currentIndex].toUpperCase() === 'IKS' || parts[currentIndex].toUpperCase() === 'VAC')) {
      unitType = parts[currentIndex].toUpperCase();
      currentIndex++;
    }

    // Auto-assign unitType if the subject itself is a general subject
    const genSubjs = ['SEC', 'IKS', 'VAC'];
    if (!unitType && genSubjs.includes(subject.toUpperCase())) {
      unitType = subject.toUpperCase();
    }

    if (parts[currentIndex]) {
      category = parts[currentIndex];
      currentIndex++;
    } else {
      return; // No category found
    }

    // PAPERS MODE: Only include if explicitly in "Papers" folder
    if (category.toLowerCase() !== 'papers') {
      return;
    }

    let examType = null;
    if (parts[currentIndex] && !parts[currentIndex].toLowerCase().endsWith('.pdf')) {
      examType = parts[currentIndex];
      // Normalize if possible, but keep original for now
    }

    const filename = path.basename(full);
    const semNum = parseInt(semKey.replace(/\D/g, ''), 10);
    const year = extractYear(filename);
    const titleGuess = cleanTitle(filename);
    const side = readSidecar(full);
    const courseCode = (side && side.courseCode) || extractCourseCodeFromName(filename, semNum);
    
    // Construct a clean, readable Title (e.g., "Major — Physics 201" or "Physics • SEC — ...")
    let typeStr = unitType || courseType || "";
    // If it's a general subject (SEC/IKS/VAC), prepend the core subject (courseType) if unitType is present
    if (unitType && courseType && ['SEC', 'IKS', 'VAC'].includes(unitType.toUpperCase())) {
      typeStr = `${courseType} • ${unitType}`;
    }
    const cleanFileName = titleGuess || filename;
    const displayTitle = typeStr ? `${typeStr} — ${cleanFileName}` : cleanFileName;

    let description = (side && side.description) || '';
    if (examType && !description.includes(examType)) {
      description = description ? `${examType} • ${description}` : examType;
    }

    const entry = {
      subject: (side && side.subject) || subject,
      title: (side && side.title) || displayTitle,
      courseType: courseType, // Store raw course type for robust filtering
      courseCode: courseCode || null,
      unitType: unitType,
      year: (side && side.year) || year,
      file: rel.replace(/^\/+/, ''),
      description: description,
      size: fs.statSync(full).size
    };
    addToGlobalIndex(entry, 'Papers', semKey, subject);

    grouped[semKey] = grouped[semKey] || [];
    grouped[semKey].push(entry);
  });
  

  // Merge with existing and write
  const allSemKeys = new Set([...Object.keys(grouped)]);
  // Also scan for existing sem_X.json files to ensure we clear any that are now empty
  const exFiles = fs.readdirSync(dataDir).filter(f => /^sem_\d+\.json$/.test(f));
  exFiles.forEach(f => allSemKeys.add(f.replace('.json', '')));

  allSemKeys.forEach(semKey => {
    const entries = grouped[semKey] || [];
    const outPath = path.join(dataDir, `${semKey}.json`);
    let existing = [];
    if (fs.existsSync(outPath)) {
      try { existing = JSON.parse(fs.readFileSync(outPath, 'utf8')); } catch (e) { existing = []; }
    }
    const existingMap = new Map((existing || []).map(e => [String(e.file), e]));

    // We only want to keep entries that were found in the current scan (strict mode)
    const merged = entries.map(e => {
      const ex = existingMap.get(e.file);
      if (ex) {
        // Prioritize generated fields if they are more informative or required for UI logic
        return {
          ...e,
          // If the existing title doesn't start with the course type but the new one does, 
          // we favor the new one to fix visibility issues.
          title: (e.title.toLowerCase().startsWith(e.courseType.toLowerCase()) && !ex.title.toLowerCase().startsWith(e.courseType.toLowerCase())) 
                 ? e.title : (['SEC', 'IKS', 'VAC'].includes(e.unitType?.toUpperCase()) ? e.title : (ex.title || e.title)),
          description: ex.description || e.description,
          year: ex.year || e.year,
          subject: ex.subject || e.subject
        };
      }
      return e;
    });

    merged.sort((a, b) => (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title));
    fs.writeFileSync(outPath, JSON.stringify(merged, null, 2) + '\n', 'utf8');
    console.log('Wrote', outPath, merged.length, 'entries');
  });
}

function processLegacyPaper(full, rel, semKey, subject, grouped) {
    const filename = path.basename(full);
    const year = extractYear(filename);
    const titleGuess = cleanTitle(filename);
    const side = readSidecar(full);

    const entry = {
      subject: (side && side.subject) || subject,
      title: (side && side.title) || titleGuess || filename,
      year: (side && side.year) || year,
      file: rel.replace(/^\/+/, ''),
      description: (side && side.description) || '',
      size: fs.statSync(full).size
    };
    addToGlobalIndex(entry, 'Papers', semKey, subject);

    grouped[semKey] = grouped[semKey] || [];
    grouped[semKey].push(entry);
}

// Run logic
try {
  generateSyllabus();
  generatePapers();
  
  const searchIndexPath = path.join(dataDir, 'search_index.json');
  fs.writeFileSync(searchIndexPath, JSON.stringify(globalSearchIndex, null, 0) + '\n', 'utf8');
  console.log(`Wrote ${searchIndexPath} with ${globalSearchIndex.length} items for global search.`);
  
  console.log('Done.');
} catch (err) {
  console.error('Error in generation script:', err);
  process.exit(1);
}