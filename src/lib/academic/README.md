# Academic Document Analysis

A deterministic library for extracting academic records from PDF transcripts and calculating grade point averages (GPA).

## Architecture

- `types.ts`: shared academic data model.
- `gpa.ts`: weighted and arithmetic GPA calculation.
- `pdf/text.ts`: geometric text extraction using PDF.js.
- `pdf/rows.ts`: reconstruction of text rows.
- `parsers/polito.ts`: Politecnico di Torino transcript parser.

The library is independent of the application database, authentication system, and user interface.

## Supported Features

- Standard PoliTO transcript layouts.
- Numeric grades, honors, passed and pending activities.
- Decimal credits and multiple SSD credit allocations.
- Multi-page tables and credit continuations.
- Wrapped course descriptions.
- Displaced dates and annotation markers.
- Recognized, supernumerary, and OFA activities.
- Composite annotation legends.

## GPA Policy

The default GPA is weighted by academic credits.

- Honors are equivalent to 30 by default.
- Recognized and supernumerary graded activities are included.
- Activities without numeric grades are excluded.
- Results retain full numerical precision.

Alternative honors values can be configured through `GpaOptions`. The treatment of supernumerary activities remains provisional.

## Development Tools

Extract a single document:

```bash
pnpm academic:extract /path/to/transcript.pdf
```

Inspect individual academic activities locally:

```bash
pnpm academic:extract /path/to/transcript.pdf --details
```

Analyze a dataset containing `studypath.pdf` files:

```bash
pnpm academic:batch /path/to/dataset
```

Inspect structural row signatures in recognized transcripts:

```bash
pnpm exec tsx scripts/academic-diagnose.ts /path/to/dataset
```

Run the academic unit tests:

```bash
pnpm exec vitest run src/lib/academic
```

## Historical Validation

The validation tools compare extracted GPAs with declared GPAs exported from an existing recruitment database.

The CSV must contain `name`, `surname`, and `gpa` columns. The optional `degree` column enables degree-level counts.

Candidate directories are matched using normalized surname and name. Ambiguous matches are excluded.

The following Bash command produces an aggregate statistical report:

```bash
(
  set -o pipefail
  pnpm exec tsx scripts/academic-validation-data.ts /path/to/dataset \
    | python3 scripts/academic-validate.py /path/to/export.csv
)
```

The report compares weighted and arithmetic averages, alternative honors values, activity inclusion policies, rounding, and truncation. These alternative policies are evaluated for research and validation purposes only.

## Privacy and Security

- Real transcripts, candidate information, database exports, and individual validation results must never be committed to Git.
- Keep all private datasets and validation results outside the repository.
- The validation data producer emits sensitive information through standard output and must only be used in a trusted local pipeline.
- The `--details` and `--local-outliers` options may expose individual academic information and are intended exclusively for local inspection.
- Tests must use synthetic academic records.
- No external analysis service or database connection is required.

## Known Limitations

- Only recognized PoliTO transcript layouts are currently supported.
- Scanned documents without extractable text are not supported.
- Rotated documents are not explicitly normalized.
- Cross-page continuation handling relies on layout heuristics.
- Missing table headers may cause activities to be overlooked.
- Unknown or conflicting annotation legends require further handling.
- Successful parsing does not guarantee extraction accuracy.
- Historical validation does not constitute independent validation.
- Declared GPAs are not necessarily authoritative reference values.
- Alternative GPA policies may have different comparison sample sizes.

This module checks academic data consistency. It does not authenticate documents or establish candidate identity.

Incomplete or inconsistent results require manual review and must not be used for automatic admission or rejection decisions.
