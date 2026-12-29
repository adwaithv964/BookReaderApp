/**
 * Generates minimal, spec-valid multi-page PDF byte arrays in memory for
 * automated tests and benchmarks without committing large binary fixtures.
 */
export function buildSyntheticPdf(pageCount: number): Uint8Array {
  const safePages = Math.max(1, Math.floor(pageCount));
  const objects: string[] = [];

  // Object 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages tree (kids start at object 4, 2 objects per page)
  const kidRefs: string[] = [];
  for (let i = 0; i < safePages; i += 1) {
    kidRefs.push(`${4 + i * 2} 0 R`);
  }
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [ ${kidRefs.join(' ')} ] /Count ${safePages} >>\nendobj\n`,
  );

  // Object 3: Built-in Helvetica font (no embedded font binary needed)
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  );

  // Objects 4..: alternating Page and Content stream
  for (let i = 0; i < safePages; i += 1) {
    const pageObjId = 4 + i * 2;
    const contentObjId = pageObjId + 1;
    const label = `BookReader Test Page ${i + 1} of ${safePages}`;
    const stream = `BT /F1 18 Tf 72 720 Td (${label}) Tj ET`;
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    );
  }

  const header = '%PDF-1.4\n';
  const offsets: number[] = [0];
  let body = header;
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefStart = body.length;
  const totalObjects = objects.length + 1;
  let xref = `xref\n0 ${totalObjects}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    const padded = String(offsets[i] ?? 0).padStart(10, '0');
    xref += `${padded} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(body + xref + trailer);
}

/**
 * Returns malformed bytes starting with a valid PDF header so tests exercise
 * the parser error path rather than magic-header validation alone.
 */
export function buildCorruptPdf(): Uint8Array {
  return new TextEncoder().encode(
    '%PDF-1.4\n1 0 obj\n<< /Type /Broken\nendobj\ntrailer\n<< /Size 2 >>\nstartxref\n9999\n%%EOF\n',
  );
}

/**
 * Returns a truncated PDF cut mid-object.
 */
export function buildTruncatedPdf(): Uint8Array {
  const full = buildSyntheticPdf(3);
  return full.slice(0, Math.floor(full.byteLength / 3));
}

/**
 * Returns a minimal PDF declaring a Standard /Encrypt dictionary so PDF.js
 * rejects it with PasswordException (`password-required`) cleanly.
 */
export function buildPasswordProtectedPdf(): Uint8Array {
  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [ 3 0 R ] /Count 1 >>\nendobj\n';
  const obj3 =
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n';
  const obj4 =
    '4 0 obj\n<< /Filter /Standard /V 1 /R 2 /O (01234567890123456789012345678901) /U (01234567890123456789012345678901) /P -4 >>\nendobj\n';
  const objs = [obj1, obj2, obj3, obj4];
  const header = '%PDF-1.4\n';
  const offsets: number[] = [0];
  let body = header;
  for (const obj of objs) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefStart = body.length;
  let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Encrypt 4 0 R /ID [<0123456789abcdef> <0123456789abcdef>] >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(body + xref + trailer);
}
