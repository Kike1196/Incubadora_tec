import unittest

from alembic.config import Config
from alembic.script import ScriptDirectory


class MigrationGraphTest(unittest.TestCase):
    def test_neon_and_incubadora_histories_share_one_merge_head(self):
        scripts = ScriptDirectory.from_config(Config("alembic.ini"))
        merge = scripts.get_revision("d9f4b7a261ce")

        self.assertEqual(scripts.get_heads(), ["d9f4b7a261ce"])
        self.assertEqual(set(merge.down_revision), {"8dbfe91a22c4", "b6d2c4e8f901"})
        self.assertEqual(scripts.get_revision("b6d2c4e8f901").down_revision, "f4e7a1c8b2d5")


if __name__ == "__main__":
    unittest.main()
