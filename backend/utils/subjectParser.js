const pdfParse = require('pdf-parse');

// Detect if a line looks like a table row with subject information
const isTableRow = (line) => {
  // Table rows usually contain a subject code pattern
  const hasSubjectCode = /[A-Z]{2,4}[A-Z]?\d{4}/i.test(line);
  // Check if it's not just a header or separator
  const notHeader = !/^(sl|s\.?no|category|course\s*code|course|subject|credit|marks|evaluation|contact|hrs)/i.test(line.trim());
  const notSeparator = !/^[-=_|+\s]+$/.test(line);
  return hasSubjectCode && notHeader && notSeparator;
};

// Extract table rows from text
const extractTableRows = (text) => {
  const lines = text.split('\n');
  const tableRows = [];
  let inTable = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Skip empty lines
    if (!line) continue;
    
    // Check for table headers
    const isHeader = /^(s\.?no|sl\.?no|code|subject|name|course)/i.test(line);
    if (isHeader) {
      inTable = true;
      continue;
    }
    
    // Check for table separators
    if (/^[-=_|+\s]+$/.test(line)) {
      inTable = true;
      continue;
    }
    
    // If we're in a table and find a row with subject code
    if (isTableRow(line)) {
      inTable = true;
      tableRows.push(line);
    }
    // Exit table if we hit non-table content
    else if (inTable && !isHeader) {
      // Check if the next few lines are also not table-like
      let consecutiveNonTable = 0;
      for (let j = i; j < Math.min(i + 3, lines.length); j++) {
        if (!isTableRow(lines[j].trim())) consecutiveNonTable++;
      }
      if (consecutiveNonTable >= 2) {
        inTable = false;
      }
    }
  }
  
  return tableRows;
};

// Parse a table row to extract subject information
const parseTableRow = (row) => {
  let code = '';
  let name = '';
  
  // Extract subject code (pattern like CSPC3001, HSHS3003, KCMC3002)
  const codeMatch = row.match(/([A-Z]{2,4}[A-Z]?\d{4})/i);
  if (codeMatch) {
    code = codeMatch[1].toUpperCase();
    
    // Extract everything after the code as the subject name
    const afterCode = row.substring(row.indexOf(codeMatch[0]) + codeMatch[0].length).trim();
    
    // The name is typically the next text segment before numbers like "3-0-0" or "0-0-3"
    // Split by multiple spaces or patterns like contact hours (3-0-0, 0-0-3)
    const nameMatch = afterCode.match(/^([A-Za-z][A-Za-z\s&,\-()]+?)\s+(?:\d+-\d+-\d+|\d+\.?\d*|$)/);
    if (nameMatch) {
      name = nameMatch[1].trim();
    } else {
      // Fallback: take text until we hit patterns like multiple spaces, numbers, or end
      const fallbackMatch = afterCode.match(/^([A-Za-z][A-Za-z\s&,\-()]+?)(?:\s{2,}|\s+\d|$)/);
      if (fallbackMatch) {
        name = fallbackMatch[1].trim();
      } else {
        // Last resort: just take the text
        name = afterCode.split(/\s{2,}/)[0] || afterCode;
      }
    }
  }
  
  // Clean up the name - remove trailing "and" artifacts and extra spaces
  name = name.replace(/\s+/g, ' ').replace(/\s+(and|&)\s*$/i, '').trim();
  
  return { code, name };
};

// Parse subject list from text content (table-aware)
const parseSubjectText = (text) => {
  const subjects = [];
  const seenCodes = new Set();
  
  
  // First, try to extract from tables
  const tableRows = extractTableRows(text);
  
  if (tableRows.length > 0) {
    // Parse table rows
    for (const row of tableRows) {
      const { code, name } = parseTableRow(row);
      
      // Validate and add
      if (code && name && name.length >= 3 && name.length <= 200 && !seenCodes.has(code)) {
        subjects.push({
          name: name.trim(),
          code: code.toUpperCase(),
          description: ''
        });
        seenCodes.add(code);
      }
    }
  }
  
  // If no table found, fall back to line-by-line parsing (legacy mode)
  if (subjects.length === 0) {
    const lines = text.split('\n').filter(line => line.trim().length > 0);
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Skip headers, page numbers, or very short lines
      if (trimmedLine.length < 3 || 
          /^(subject|code|name|s\.?no|sl\.?no|page|\d+)$/i.test(trimmedLine) ||
          /^[-=_*#|+]+$/.test(trimmedLine)) {
        continue;
      }
      
      let name = '';
      let code = '';
      
      // Pattern 1: Code - Name or Code: Name
      const pattern1 = /^([A-Z]{2,4}\d{3,4})\s*[-:]\s*(.+)$/i;
      const match1 = trimmedLine.match(pattern1);
      if (match1) {
        code = match1[1].toUpperCase();
        name = match1[2].trim();
      }
      
      // Pattern 2: Code Name (space separated)
      else {
        const pattern2 = /^([A-Z]{2,4}\d{3,4})\s+(.+)$/i;
        const match2 = trimmedLine.match(pattern2);
        if (match2) {
          code = match2[1].toUpperCase();
          name = match2[2].trim();
        }
      }
      
      // Pattern 3: Name (Code)
      if (!code && !name) {
        const pattern3 = /^(.+?)\s*\(([A-Z]{2,4}\d{3,4})\)$/i;
        const match3 = trimmedLine.match(pattern3);
        if (match3) {
          name = match3[1].trim();
          code = match3[2].toUpperCase();
        }
      }
      
      // Clean up the name
      if (name) {
        name = name.replace(/\s+/g, ' ').replace(/[:\-]\s*$/, '').trim();
      }
      
      // Add to subjects if valid and not duplicate
      if (code && name && name.length >= 3 && name.length <= 200 && !seenCodes.has(code)) {
        subjects.push({
          name,
          code,
          description: ''
        });
        seenCodes.add(code);
      }
    }
  }
  
  return subjects;
};

// Generate a subject code from the subject name
const generateCodeFromName = (name) => {
  // Extract uppercase letters and first digit if present
  const letters = name.match(/[A-Z]/g);
  const prefix = letters ? letters.slice(0, 3).join('') : 'SUB';
  
  // Use hash of name to generate a unique number
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash) + name.charCodeAt(i);
    hash = hash & hash;
  }
  const num = Math.abs(hash % 1000).toString().padStart(3, '0');
  
  return `${prefix}${num}`;
};

// Parse PDF file for subjects
const parseSubjectPDF = async (pdfBuffer) => {
  try {
    const data = await pdfParse(new Uint8Array(pdfBuffer));
    return parseSubjectText(data.text);
  } catch (error) {
    throw new Error('Failed to parse PDF: ' + error.message);
  }
};

// Main parser function
const parseSubjectFile = async (fileBuffer, fileType) => {
  try {
    if (fileType === 'application/pdf') {
      return await parseSubjectPDF(fileBuffer);
    } else if (fileType === 'text/plain') {
      const text = fileBuffer.toString('utf-8');
      return parseSubjectText(text);
    } else {
      throw new Error('Unsupported file type. Please upload PDF or TXT files.');
    }
  } catch (error) {
    throw error;
  }
};

module.exports = {
  parseSubjectFile,
  parseSubjectText
};
