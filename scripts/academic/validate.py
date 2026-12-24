import csv
import json
import math
import re
import statistics
import sys
import unicodedata

from collections import defaultdict, Counter
from pathlib import Path

def normalize(value):
    value = unicodedata.normalize('NFKD', value.casefold())
    return ''.join(
        char for char in value
        if char.isalnum() and not unicodedata.combining(char)
    )

def normalize_directory(value):
    # Duplicate applicant folders may have a Nano ID suffix.
    value = re.sub(r' - [A-Za-z0-9_-]{21}$', '', value)
    return normalize(value)


csv_path = Path(sys.argv[1])

with csv_path.open(encoding='utf-8-sig', newline='') as f:
    dialect = csv.Sniffer().sniff(
        f.read(8192),
        delimiters=',;\t'
    )
    f.seek(0)
    candidates = list(csv.DictReader(f, dialect=dialect))

index = defaultdict(list)

for candidate in candidates:
    key = normalize(candidate['surname'] + candidate['name'])
    index[key].append(candidate)

documents = [
    json.loads(line)
    for line in sys.stdin
    if line.strip()
]

document_counts = Counter(
    normalize_directory(doc['identifier'])
    for doc in documents
)

stats = Counter()
comparisons = defaultdict(list)
degrees = Counter()

show_outliers = '--local-outliers' in sys.argv[2:]
outliers = []


stats['documents'] = len(documents)
stats['csv_records'] = len(candidates)

for document in documents:
    key = normalize_directory(document['identifier'])
    matches = index.get(key, [])

    if not matches:
        stats['unmatched'] += 1
        continue

    if len(matches) != 1 or document_counts[key] != 1:
        stats['ambiguous'] += 1
        continue

    stats['matched'] += 1

    if not document['eligible']:
        stats['matched_without_gpa'] += 1
        continue

    candidate = matches[0]

    try:
        declared = float(candidate['gpa'].replace(',', '.'))
    except (ValueError, TypeError, AttributeError):
        stats['invalid_declared_gpa'] += 1
        continue

    if not math.isfinite(declared) or not 18 <= declared <= 30:
        stats['invalid_declared_gpa'] += 1
        continue

    stats['compared'] += 1

    baseline_gpa = document['averages'].get('L30_R1_S1')

    if (
        show_outliers
        and baseline_gpa is not None
        and abs(baseline_gpa - declared) > 0.50
    ):
        outliers.append({
            'directory': document['identifier'],
            'degree': candidate.get('degree'),
            'declared': declared,
            'calculated': baseline_gpa,
            'difference': baseline_gpa - declared,
            'alternatives': document['averages'],
        })

    degree = candidate.get('degree', '').lower()
    degrees[degree if degree in {'bsc', 'msc', 'phd'} else 'other'] += 1

    for policy, calculated in document['averages'].items():
        if calculated is not None and math.isfinite(calculated):
            comparisons[policy].append(calculated - declared)

print('=== ANONYMOUS VALIDATION SUMMARY ===')

for key, value in stats.items():
    print(f'{key:28} {value}')

print('\n=== COMPARED DEGREE LEVELS ===')

for degree, count in sorted(degrees.items()):
    print(f'{degree:28} {count}')

print('\n=== GPA POLICY COMPARISON ===')

print(
    f'{"Policy":14} {"N":>3} {"MAE":>8} {"Median":>8} '
    f'{"Bias":>8} {"<=.01":>8} {"<=.05":>8} '
    f'{"<=.10":>8} {"<=.50":>8} {"Max":>8}'
)

results = []

for policy, differences in comparisons.items():
    absolute = [abs(d) for d in differences]
    n = len(absolute)

    def within(threshold):
        return 100 * sum(
            d <= threshold + 1e-9 for d in absolute
        ) / n

    results.append({
        'policy': policy,
        'n': n,
        'mae': statistics.mean(absolute),
        'median': statistics.median(absolute),
        'bias': statistics.mean(differences),
        'within01': within(0.01),
        'within05': within(0.05),
        'within10': within(0.10),
        'within50': within(0.50),
        'maximum': max(absolute),
    })

for r in sorted(results, key=lambda x: (x['mae'], x['policy'])):
    print(
        f"{r['policy']:14} {r['n']:3d} "
        f"{r['mae']:8.4f} {r['median']:8.4f} "
        f"{r['bias']:8.4f} "
        f"{r['within01']:7.1f}% "
        f"{r['within05']:7.1f}% "
        f"{r['within10']:7.1f}% "
        f"{r['within50']:7.1f}% "
        f"{r['maximum']:8.4f}"
    )

print('\n=== BASELINE DISCREPANCY ANALYSIS ===')

baseline = comparisons.get('L30_R1_S1', [])
absolute = [abs(d) for d in baseline]

for threshold in [0.005, 0.01, 0.05, 0.10, 0.50, 1, 2, 3]:
    count = sum(d > threshold + 1e-9 for d in absolute)
    print(f'Absolute difference > {threshold:5.3f}: {count}')

print('\n=== BASELINE SENSITIVITY ANALYSIS ===')

for threshold in [0.05, 0.10, 0.50, 1.00]:
    subset = [d for d in baseline if abs(d) <= threshold + 1e-9]

    if subset:
        mae = statistics.mean(abs(d) for d in subset)
        bias = statistics.mean(subset)

        print(
            f'Within {threshold:.2f}: '
            f'N={len(subset)}, '
            f'MAE={mae:.6f}, '
            f'Bias={bias:.6f}'
        )

print('\n=== BASELINE ERROR DIRECTION ===')

print('Calculated higher by > 0.50:',
      sum(d > 0.50 for d in baseline))

print('Calculated lower by > 0.50:',
      sum(d < -0.50 for d in baseline))


if show_outliers:
    print('\n=== PRIVATE LOCAL OUTLIER INSPECTION ===')
    print('DO NOT SHARE THIS SECTION.')

    for outlier in sorted(
        outliers,
        key=lambda item: abs(item['difference']),
        reverse=True,
    ):
        print(json.dumps(outlier, indent=2, ensure_ascii=False))
