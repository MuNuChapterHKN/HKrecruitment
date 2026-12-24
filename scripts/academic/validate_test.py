import json
import subprocess
import sys
import tempfile
import unittest

from pathlib import Path


VALIDATOR = Path(__file__).with_name('validate.py')
SUFFIX = '0123456789abcdefghijk'


def document(identifier):
    return {
        'identifier': identifier,
        'eligible': True,
        'format': 'polito',
        'averages': {'L30_R1_S1': 28.0},
    }


class ValidationMatchingTests(unittest.TestCase):
    def validate(self, documents, records):
        with tempfile.TemporaryDirectory() as directory:
            csv_path = Path(directory) / 'synthetic.csv'

            csv_path.write_text(
                'surname,name,gpa,degree\n'
                + '\n'.join(records)
                + '\n',
                encoding='utf-8',
            )

            result = subprocess.run(
                [sys.executable, str(VALIDATOR), str(csv_path)],
                input='\n'.join(json.dumps(doc) for doc in documents),
                capture_output=True,
                text=True,
                check=True,
            )

        summary = result.stdout.split(
            '=== COMPARED DEGREE LEVELS ==='
        )[0]

        return {
            key: int(value)
            for key, value in (
                line.split()
                for line in summary.splitlines()
                if line.strip() and not line.startswith('===')
            )
        }

    def test_unique_candidate(self):
        stats = self.validate(
            [document('EXAMPLE ALICE')],
            ['Example,Alice,28,bsc'],
        )

        self.assertEqual(stats['compared'], 1)

    def test_suffixed_directory(self):
        stats = self.validate(
            [document(f'EXAMPLE ALICE - {SUFFIX}')],
            ['Example,Alice,28,bsc'],
        )

        self.assertEqual(stats['compared'], 1)

    def test_ambiguous_directories(self):
        stats = self.validate(
            [
                document('EXAMPLE ALICE'),
                document(f'EXAMPLE ALICE - {SUFFIX}'),
            ],
            ['Example,Alice,28,bsc'],
        )

        self.assertEqual(stats['ambiguous'], 2)
        self.assertEqual(stats.get('compared', 0), 0)

    def test_ambiguous_csv_records(self):
        stats = self.validate(
            [document('EXAMPLE ALICE')],
            [
                'Example,Alice,28,bsc',
                'Example,Alice,29,msc',
            ],
        )

        self.assertEqual(stats['ambiguous'], 1)
        self.assertEqual(stats.get('compared', 0), 0)

    def test_hyphenated_surname(self):
        stats = self.validate(
            [document('EXAMPLE-SAMPLE ALICE')],
            ['Example-Sample,Alice,28,bsc'],
        )

        self.assertEqual(stats['compared'], 1)

    def test_invalid_suffix_is_not_removed(self):
        stats = self.validate(
            [document('EXAMPLE ALICE - invalid')],
            ['Example,Alice,28,bsc'],
        )

        self.assertEqual(stats['unmatched'], 1)
        self.assertEqual(stats.get('compared', 0), 0)


if __name__ == '__main__':
    unittest.main()
