# Academic Document Analysis

A deterministic library for extracting academic information from PDF documents, calculating grade point averages (GPA), and supporting manual verification of recruitment application data.

The library operates on extractable PDF text and geometric layout information. It does not use OCR, artificial intelligence, external analysis services, or database connections.

## Architecture

- `analyze.ts`: public analysis interface, document classification, and result orchestration.
- `types.ts`: shared academic data model.
- `gpa.ts`: weighted and arithmetic GPA calculation.
- `pdf/text.ts`: geometric text extraction using PDF.js.
- `pdf/rows.ts`: reconstruction of text rows.
- `parsers/polito.ts`: Politecnico di Torino academic transcript parser.
- `parsers/polito-metadata.ts`: academic identity and programme metadata extraction.
- `scripts/academic/`: development, diagnostic, and validation tools at the repository root.

The library is independent of the application database, authentication system, and user interface.

## Public Interface

Application integrations should use `analyzeAcademicPdf()` from `analyze.ts` rather than invoking individual parsers directly.

```typescript
import { analyzeAcademicPdf } from '@/lib/academic/analyze';

const result = await analyzeAcademicPdf(data, pdfjs, signal);
```

The function accepts PDF data as a `Uint8Array`, a compatible PDF.js implementation, and an optional `AbortSignal`.

The caller is responsible for loading and configuring PDF.js for the execution environment.

The candidate dashboard uses this interface in the browser after an operator explicitly requests analysis of the Study Path document. It retrieves the document through the existing authorized document endpoint, keeps results in component memory only, and invalidates them when the active document changes. Analysis results are not persisted or sent to an external service.

`analyzeAcademicPages()` provides the same analysis interface for previously extracted PDF text pages.

The analysis result includes:

- `status`: primary analysis outcome.
- `format`: recognized document layout.
- `complete`: completeness of the applicable document analysis.
- `pageCount` and `pagesWithoutText`: document readability information.
- `metadata`: extracted academic metadata.
- `exams`: extracted academic activities.
- `gpa`: GPA calculation result, when available.
- `issues`: structural extraction diagnostics.
- `warnings`: independent metadata warnings.

A successful GPA calculation does not imply that all metadata has been extracted or that the document is authentic.

## Supported Documents

The library supports recognized PoliTO academic declaration and transcript layouts, including current enrolments and completed or historical careers.

| Feature                      | BSc | MSc | PhD            |
| ---------------------------- | --- | --- | -------------- |
| Full name                    | Yes | Yes | Yes            |
| Student identifier           | Yes | Yes | Yes            |
| Degree programme             | Yes | Yes | Yes            |
| Degree type                  | Yes | Yes | Yes            |
| Academic activity extraction | Yes | Yes | No             |
| GPA calculation              | Yes | Yes | Not applicable |

PhD documents are processed for academic metadata only. GPA calculation is not required for doctoral programmes.

Other institutions and unsupported document layouts require manual review.

## Academic Metadata

The metadata model contains:

- `fullName`: full name in the order reported by the document.
- `studentId`: student identifier represented as a string.
- `degreeProgram`: original degree programme denomination.
- `degreeType`: normalized degree type (`bsc`, `msc`, or `phd`).

Unavailable or ambiguous fields are represented by `null`. The entire metadata object may also be `null` when the document introduction cannot be recognized.

Metadata extraction is independent of GPA availability. Documents without examination grades or study plans may still provide complete academic metadata.

The library does not compare extracted metadata against application records. Such comparisons are the responsibility of the application integration.

## Academic Activity Extraction

The transcript parser supports:

- Standard PoliTO transcript layouts.
- Numeric grades, honors, passed and pending activities.
- Decimal credits and multiple SSD credit allocations.
- Multi-page tables and credit continuations.
- Wrapped course descriptions.
- Displaced dates and annotation markers.
- Recognized, supernumerary, and OFA activities.
- Composite annotation legends.

Additional safeguards detect ambiguous table continuations, unresolved annotations, conflicting annotation legends, invalid dates, and possible graded activities outside recognized tables.

Incomplete extraction prevents the public analysis interface from returning a calculated GPA.

## Analysis Outcomes

| Status                    | Meaning                                                             |
| ------------------------- | ------------------------------------------------------------------- |
| `success`                 | GPA calculated from a complete transcript extraction.               |
| `gpa_not_applicable`      | Recognized PhD declaration; GPA is not required.                    |
| `no_graded_activities`    | Recognized transcript without numerical grades.                     |
| `grades_not_included`     | Recognized study plan exported without examination grades.          |
| `study_plan_not_included` | Recognized declaration without identifiable study plan information. |
| `incomplete_extraction`   | Incomplete or ambiguous transcript extraction.                      |
| `unsupported_format`      | Document structure does not match a supported layout.               |
| `no_text`                 | No extractable PDF text is available.                               |
| `processing_error`        | Document processing failed.                                         |

The absence of study plan information is detected heuristically and does not establish which export options were selected.

Documents containing grade-free tables and unreadable pages are classified as incomplete extractions rather than definitively grade-free documents.

The supported document format identifiers are:

- `polito`
- `polito_phd`
- `polito_without_grades`
- `polito_without_study_plan`
- `unsupported`
- `unknown`

### Independent Warnings

- `metadata_missing`: the document introduction could not be recognized.
- `metadata_incomplete`: one or more metadata fields could not be determined.

Metadata warnings do not invalidate an otherwise complete GPA calculation.

The application should evaluate the primary status, completeness, metadata availability, and warnings independently.

The `getManualReviewReasons(result)` function provides a shared interpretation of analysis outcomes, warnings, and structural issues. It returns a deduplicated list of reasons requiring manual document review.

An empty list indicates that no extraction-related review reasons were identified. It does not establish candidate eligibility, document authenticity, or agreement with application records.

## GPA Policy

The default GPA is weighted by academic credits.

- Honors are equivalent to 30 by default.
- Recognized and supernumerary graded activities are included.
- Activities without numeric grades are excluded.
- Results retain full numerical precision.
- Rounding is performed only for presentation.

Alternative honors values can be configured through `GpaOptions`. The treatment of supernumerary activities remains provisional because the historical dataset does not distinguish the evaluated inclusion policies.

The public analysis interface does not expose a partial GPA when transcript extraction is incomplete.

## Development Tools

All academic development tools are located in `scripts/academic/`.

### Individual Document Analysis

Analyze a single document:

```bash
pnpm academic:extract /path/to/transcript.pdf
```

Inspect extracted metadata and individual academic activities locally:

```bash
pnpm academic:extract /path/to/transcript.pdf --details
```

The individual extraction command may expose private academic information even without `--details`.

Exit codes:

- `0`: complete analysis without metadata warnings.
- `1`: processing error or invalid usage.
- `2`: incomplete analysis or metadata warnings.

### Dataset Analysis

Generate an anonymous aggregate report:

```bash
pnpm academic:batch /path/to/dataset latest
```

Supported dataset versions:

| Version    | Selection                                                 |
| ---------- | --------------------------------------------------------- |
| `original` | Original `studypath.pdf` documents only.                  |
| `latest`   | Most recent document version in each candidate directory. |
| `all`      | All original and replacement document versions.           |

The default version is `original`.

Replacement documents are identified by their timestamped filenames. The `latest` selection is based on these filenames and does not verify the active document reference stored in the application database.

The batch report includes analysis outcomes, metadata coverage, academic activity counts, extraction diagnostics, warnings, and processing performance.

### Diagnostics

Generate anonymous document diagnostics:

```bash
pnpm academic:diagnose /path/to/dataset latest
```

Include structural row signatures:

```bash
pnpm academic:diagnose /path/to/dataset all --structure
```

Identify documents requiring manual inspection:

```bash
pnpm academic:diagnose /path/to/dataset latest --local-details
```

The `--local-details` option exposes private document paths and is intended exclusively for trusted local inspection.

### Automated Tests

Run the academic unit tests:

```bash
pnpm exec vitest run src/lib/academic
```

Tests cover GPA calculation, geometric row reconstruction, transcript parsing, metadata extraction, document classification, and the public analysis interface.

All test fixtures use synthetic academic records.

## Historical Validation

The validation tools compare extracted GPAs with declared GPAs exported from an existing recruitment database.

The CSV must contain `name`, `surname`, and `gpa` columns. The optional `degree` column enables degree-level counts.

Candidate directories are matched using normalized surname and name. Ambiguous matches are excluded.

Nano ID suffixes added to duplicate applicant directory names are removed before matching. Ambiguous document and CSV associations are excluded.

Validate original documents:

```bash
pnpm academic:validate /path/to/dataset /path/to/export.csv original
```

Validate the most recent document versions:

```bash
pnpm academic:validate /path/to/dataset /path/to/export.csv latest
```

Inspect individual discrepancies locally:

```bash
pnpm academic:validate /path/to/dataset /path/to/export.csv latest --local-outliers
```

Validation supports `original` and `latest` only, avoiding comparisons involving multiple document versions for the same candidate.

The validation report compares 17 GPA policies, including weighted and arithmetic averages, alternative honors values, activity inclusion policies, rounding, and truncation.

Alternative policies are evaluated for research and validation purposes only.

The validation pipeline operates locally and does not create intermediate files containing candidate information.

Historical validation measures agreement with declared GPAs rather than independently establishing the accuracy of extracted academic records.

## Privacy and Security

- Real transcripts, candidate information, database exports, and individual validation results must never be committed to Git.
- Keep all private datasets and validation results outside the repository.
- The validation data producer emits sensitive information through standard output and must only be used in a trusted local pipeline.
- Individual document extraction may expose private academic information.
- The `--details`, `--local-details`, and `--local-outliers` options are intended exclusively for trusted local inspection.
- Standard batch and diagnostic reports contain aggregate information rather than individual academic records.
- Tests must use synthetic academic records.
- No OCR, artificial intelligence, external analysis service, or database connection is required.
- Extracted personal information must not be included in application telemetry or diagnostic logs.

## Known Limitations

- Only recognized PoliTO document layouts are currently supported.
- Metadata extraction supports recognized Italian declaration structures.
- Scanned documents without extractable text are not supported.
- Rotated documents are not explicitly normalized.
- Cross-page continuation handling relies on layout heuristics.
- Activities outside recognized tables may remain undetected.

Potential headerless continuations are reported conservatively using the preceding table geometry, without automatically associating them with extracted activities.

- Document classification relies on structural and textual indicators.
- Metadata extraction may be incomplete even when GPA calculation succeeds.
- Successful parsing does not guarantee extraction accuracy.
- Cancellation is supported, but immediate interruption of PDF extraction is not guaranteed.
- Historical validation does not constitute independent validation.
- Declared GPAs are not necessarily authoritative reference values.
- Alternative GPA policies may have different comparison sample sizes.
- The latest document version inferred from filenames may differ from the active database reference.

This module checks academic data consistency. It does not authenticate documents or establish candidate identity.

Incomplete or inconsistent results require manual review and must not be used for automatic admission or rejection decisions.
