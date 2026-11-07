import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  organizePdfPages,
  PageOrganizeItem,
  PageRange,
  validatePageRange,
  mergePageRanges,
  getShiftClickRangeIds,
  getPageIdsFromRanges,
  summarizeSelectedPageRanges,
} from '../src/services/organizeServices';

async function createNumberedTestPdf(totalPages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= totalPages; i++) {
    // Encode original page number in width (500 + i) so we can verify exact surviving pages after export
    doc.addPage([500 + i, 700]);
  }
  return await doc.save();
}

async function runTests() {
  console.log('=== Testing Organize PDF Advanced Selection & Bulk Deletion ===');

  const TOTAL_PAGES = 150;
  const pdfBytes = await createNumberedTestPdf(TOTAL_PAGES);

  const initialPages: PageOrganizeItem[] = Array.from({ length: TOTAL_PAGES }, (_, idx) => ({
    id: `page-${idx + 1}`,
    originalPageNumber: idx + 1,
    rotation: 0,
  }));

  // 1. Test Individual Selection & Shift + Click Selection (64 -> 129 and 129 -> 64)
  {
    const selected = new Set<string>();
    // Normal click on page 3 (index 2)
    selected.add(initialPages[2].id);
    assert.equal(selected.size, 1);

    // Click page 64 (index 63), then Shift + Click page 129 (index 128)
    const anchorIdx = 63; // page 64
    const targetIdx = 128; // page 129
    selected.add(initialPages[anchorIdx].id);
    const shiftForwardIds = getShiftClickRangeIds(initialPages, anchorIdx, targetIdx);
    assert.equal(shiftForwardIds.length, 66, 'Pages 64–129 inclusive should be 66 pages');
    assert.equal(shiftForwardIds[0], 'page-64');
    assert.equal(shiftForwardIds[shiftForwardIds.length - 1], 'page-129');

    shiftForwardIds.forEach((id) => selected.add(id));
    assert.equal(selected.size, 67, 'Page 3 + Pages 64–129 should equal 67 selected pages');

    // Backward Shift + Click: Click page 129 (index 128), Shift + Click page 64 (index 63)
    const shiftBackwardIds = getShiftClickRangeIds(initialPages, 128, 63);
    assert.deepEqual(shiftBackwardIds, shiftForwardIds, 'Backward Shift+Click must select the exact same range');
    console.log('✓ Passed: Individual selection & Shift + Click range selection (64–129 forward & backward)');
  }

  // 2. Test Invalid Inputs, Reversed Ranges, and Duplicate Range Prevention
  {
    assert.equal(validatePageRange('', '10', TOTAL_PAGES).valid, false, 'Empty from input should fail');
    assert.equal(validatePageRange('5', '', TOTAL_PAGES).valid, false, 'Empty to input should fail');
    assert.equal(validatePageRange('abc', '10', TOTAL_PAGES).valid, false, 'Non-numeric input should fail');
    assert.equal(validatePageRange('2.5', '10', TOTAL_PAGES).valid, false, 'Decimal input should fail');
    assert.equal(validatePageRange(0, 10, TOTAL_PAGES).valid, false, 'Page 0 should fail');
    assert.equal(validatePageRange(-3, 10, TOTAL_PAGES).valid, false, 'Negative page should fail');
    assert.equal(validatePageRange(1, 151, TOTAL_PAGES).valid, false, 'Page > totalPages should fail');
    assert.equal(validatePageRange(129, 64, TOTAL_PAGES).valid, false, 'Reversed range 129–64 should fail');

    const existing: PageRange[] = [{ id: 'r1', from: 64, to: 129 }];
    const exactDup = validatePageRange(64, 129, TOTAL_PAGES, existing);
    assert.equal(exactDup.valid, false, 'Exact duplicate range 64–129 should be rejected');

    const subsetDup = validatePageRange(70, 90, TOTAL_PAGES, existing);
    assert.equal(subsetDup.valid, false, 'Subset duplicate range 70–90 inside 64–129 should be rejected');

    const selfEdit = validatePageRange(64, 130, TOTAL_PAGES, existing, 'r1');
    assert.equal(selfEdit.valid, true, 'Editing existing range r1 to 64–130 should be allowed');
    console.log('✓ Passed: Validation of invalid inputs, reversed ranges, and duplicate selections');
  }

  // 3. Test Overlapping and Adjacent Range Merging
  {
    const rawRanges: PageRange[] = [
      { id: 'r1', from: 5, to: 12 },
      { id: 'r2', from: 10, to: 18 }, // Overlaps with 5–12 -> 5–18
      { id: 'r3', from: 19, to: 25 }, // Adjacent to 5–18 -> 5–25
      { id: 'r4', from: 64, to: 129 },
    ];
    const merged = mergePageRanges(rawRanges);
    assert.equal(merged.length, 2, 'Overlapping and adjacent ranges should merge into 2 ranges');
    assert.deepEqual(
      merged.map((r) => ({ from: r.from, to: r.to })),
      [
        { from: 5, to: 25 },
        { from: 64, to: 129 },
      ]
    );
    console.log('✓ Passed: Overlapping and adjacent ranges merged intelligently');
  }

  // 4. Test Multiple Ranges (5–12, 20–25, 64–129), Editing, Removing, Bulk Deletion, Undo & Exported PDF
  {
    let ranges: PageRange[] = [
      { id: 'r1', from: 5, to: 12 },
      { id: 'r2', from: 20, to: 28 },
      { id: 'r3', from: 64, to: 129 },
      { id: 'r4', from: 140, to: 145 },
    ];

    // Edit r2 from 20–28 to 20–25
    ranges = mergePageRanges(
      ranges.map((r) => (r.id === 'r2' ? { ...r, from: 20, to: 25 } : r))
    );
    // Remove r4 (140–145)
    ranges = ranges.filter((r) => r.id !== 'r4');

    assert.deepEqual(
      ranges.map((r) => `${r.from}-${r.to}`),
      ['5-12', '20-25', '64-129']
    );

    const selectedIds = new Set(getPageIdsFromRanges(initialPages, ranges));
    assert.equal(selectedIds.size, 8 + 6 + 66, 'Total selected pages should be 80');

    const summary = summarizeSelectedPageRanges(initialPages, selectedIds);
    assert.deepEqual(summary, [
      { from: 5, to: 12 },
      { from: 20, to: 25 },
      { from: 64, to: 129 },
    ]);

    // Simulate History + Bulk Delete + Undo + Re-Delete
    const history: PageOrganizeItem[][] = [initialPages];
    const afterDelete = initialPages.filter((p) => !selectedIds.has(p.id));
    history.push(afterDelete);

    assert.equal(afterDelete.length, 70, '150 - 80 deleted pages should leave 70 pages');

    // Undo should restore all 150 pages
    const afterUndo = history[history.length - 2];
    assert.equal(afterUndo.length, 150, 'Undo must restore all 150 original pages');

    // Export the 70 remaining pages and verify the actual output PDF
    const exportedBytes = await organizePdfPages(pdfBytes, afterDelete);
    const exportedDoc = await PDFDocument.load(exportedBytes);
    assert.equal(exportedDoc.getPageCount(), 70, 'Exported PDF must contain exactly 70 pages');

    // Verify every single remaining page in the exported PDF matches expected original pages
    const expectedOriginalPages: number[] = [];
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      const inDeletedRange =
        (p >= 5 && p <= 12) || (p >= 20 && p <= 25) || (p >= 64 && p <= 129);
      if (!inDeletedRange) {
        expectedOriginalPages.push(p);
      }
    }
    assert.equal(expectedOriginalPages.length, 70);

    const exportedPages = exportedDoc.getPages();
    exportedPages.forEach((pdfPage, idx) => {
      const { width } = pdfPage.getSize();
      const encodedOriginalPageNum = Math.round(width - 500);
      assert.equal(
        encodedOriginalPageNum,
        expectedOriginalPages[idx],
        `Exported page ${idx + 1} should correspond to original page ${expectedOriginalPages[idx]}`
      );
    });

    console.log('✓ Passed: Multi-range edit/remove, bulk deletion, undo, and exported PDF verification (70/150 pages)');
  }

  console.log('=== All Organize PDF tests passed! ===');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
