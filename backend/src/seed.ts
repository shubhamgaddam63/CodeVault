import bcrypt from 'bcryptjs';
import { prisma } from './db';

async function main() {
  console.log('Seeding CodeVault database...');

  const lessons = [
    {
      slug: 'python-two-sum',
      title: 'Two Sum (Multi-File)',
      language: 'python',
      difficulty: 'Beginner',
      order: 1,
      description:
        'Read `n` integers on the first line (space-separated) and `target` on the second line. Print the two 0-based indices `i j` whose values sum to `target`. Use `utils.py` for the helper function!',
      starterFiles: JSON.stringify([
        {
          path: 'main.py',
          content:
            'from utils import two_sum\n\nnums = list(map(int, input().split()))\ntarget = int(input())\ni, j = two_sum(nums, target)\nprint(f"{i} {j}")\n',
        },
        {
          path: 'utils.py',
          content:
            'def two_sum(nums, target):\n    seen = {}\n    for i, num in enumerate(nums):\n        if target - num in seen:\n            return seen[target - num], i\n        seen[num] = i\n    return -1, -1\n',
        },
      ]),
      testCases: JSON.stringify([
        { name: 'Basic pair', stdin: '2 7 11 15\n9\n', expectedOutput: '0 1' },
        { name: 'Middle pair', stdin: '3 2 4\n6\n', expectedOutput: '1 2' },
      ]),
    },
    {
      slug: 'js-palindrome',
      title: 'Palindrome Checker',
      language: 'javascript',
      difficulty: 'Beginner',
      order: 1,
      description:
        'Read a string from `stdin` and print `true` if it is a palindrome (ignoring case and non-alphanumeric characters), otherwise `false`.',
      starterFiles: JSON.stringify([
        {
          path: 'main.js',
          content:
            'const fs = require("fs");\nconst input = fs.readFileSync(0, "utf8").trim();\nconst clean = input.toLowerCase().replace(/[^a-z0-9]/g, "");\nconst isPal = clean === clean.split("").reverse().join("");\nconsole.log(isPal ? "true" : "false");\n',
        },
      ]),
      testCases: JSON.stringify([
        { name: 'Classic phrase', stdin: 'A man, a plan, a canal: Panama\n', expectedOutput: 'true' },
        { name: 'Non-palindrome', stdin: 'hello world\n', expectedOutput: 'false' },
      ]),
    },
    {
      slug: 'ts-fibonacci',
      title: 'Fibonacci Memoized',
      language: 'typescript',
      difficulty: 'Intermediate',
      order: 1,
      description:
        'Read an integer `n` from `stdin` and print the `n`-th Fibonacci number (`fib(0)=0, fib(1)=1`).',
      starterFiles: JSON.stringify([
        {
          path: 'main.ts',
          content:
            'import * as fs from "fs";\n\nfunction fib(n: number, memo: Record<number, number> = {}): number {\n  if (n <= 1) return n;\n  if (memo[n] !== undefined) return memo[n];\n  memo[n] = fib(n - 1, memo) + fib(n - 2, memo);\n  return memo[n];\n}\n\nconst n = parseInt(fs.readFileSync(0, "utf8").trim(), 10);\nconsole.log(fib(n));\n',
        },
      ]),
      testCases: JSON.stringify([
        { name: 'fib(10)', stdin: '10\n', expectedOutput: '55' },
        { name: 'fib(0)', stdin: '0\n', expectedOutput: '0' },
      ]),
    },
    {
      slug: 'java-reverse-words',
      title: 'Reverse Words',
      language: 'java',
      difficulty: 'Beginner',
      order: 1,
      description: 'Read a line of text and print the words in reverse order.',
      starterFiles: JSON.stringify([
        {
          path: 'Main.java',
          content:
            'import java.util.*;\n\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    if (!sc.hasNextLine()) return;\n    String[] words = sc.nextLine().trim().split("\\\\s+");\n    Collections.reverse(Arrays.asList(words));\n    System.out.println(String.join(" ", words));\n  }\n}\n',
        },
      ]),
      testCases: JSON.stringify([
        { name: 'Three words', stdin: 'CodeVault is awesome\n', expectedOutput: 'awesome is CodeVault' },
      ]),
    },
    {
      slug: 'cpp-binary-search',
      title: 'Binary Search',
      language: 'cpp',
      difficulty: 'Intermediate',
      order: 1,
      description:
        'Given `n`, `n` sorted integers, and `target`, print the 0-based index of `target` or `-1`.',
      starterFiles: JSON.stringify([
        {
          path: 'main.cpp',
          content:
            '#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n  int n, target;\n  cin >> n;\n  vector<int> a(n);\n  for (int i = 0; i < n; i++) cin >> a[i];\n  cin >> target;\n  int l = 0, r = n - 1, ans = -1;\n  while (l <= r) {\n    int m = l + (r - l) / 2;\n    if (a[m] == target) { ans = m; break; }\n    if (a[m] < target) l = m + 1;\n    else r = m - 1;\n  }\n  cout << ans << "\\n";\n  return 0;\n}\n',
        },
      ]),
      testCases: JSON.stringify([
        { name: 'Found', stdin: '5\n1 3 5 7 9\n7\n', expectedOutput: '3' },
        { name: 'Not found', stdin: '4\n2 4 6 8\n5\n', expectedOutput: '-1' },
      ]),
    },
  ];

  for (const lesson of lessons) {
    await prisma.lesson.upsert({
      where: { slug: lesson.slug },
      update: lesson,
      create: lesson,
    });
  }

  // Demo user + starter template workspaces
  const demoEmail = 'student@codevault.dev';
  const passwordHash = await bcrypt.hash('password123', 10);
  const demoUser = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: { email: demoEmail, name: 'Demo Student', passwordHash },
  });

  const existingWorkspaces = await prisma.workspace.count({ where: { userId: demoUser.id } });
  if (existingWorkspaces === 0) {
    await prisma.workspace.create({
      data: {
        userId: demoUser.id,
        name: 'Python Multi-File Starter',
        description: 'Reusable Python template with modular utils',
        language: 'python',
        tags: JSON.stringify(['python', 'template', 'starter']),
        notes: '# Python Multi-File Starter\n\nUse `utils/math_helpers.py` for shared functions.',
        isTemplate: true,
        files: {
          create: [
            {
              path: 'main.py',
              content: 'from utils.math_helpers import factorial\n\nfor i in range(1, 6):\n    print(f"{i}! = {factorial(i)}")\n',
            },
            {
              path: 'utils',
              content: '',
              isFolder: true,
            },
            {
              path: 'utils/math_helpers.py',
              content: 'def factorial(n: int) -> int:\n    return 1 if n <= 1 else n * factorial(n - 1)\n',
            },
          ],
        },
      },
    });

    await prisma.workspace.create({
      data: {
        userId: demoUser.id,
        name: 'C++ Competitive Programming Starter',
        description: 'Fast I/O C++17 template for algorithms',
        language: 'cpp',
        tags: JSON.stringify(['cpp', 'algorithms', 'template']),
        notes: '# C++ CP Starter\n\nIncludes fast I/O (`ios::sync_with_stdio(false)`).',
        isTemplate: true,
        files: {
          create: [
            {
              path: 'main.cpp',
              content:
                '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n  ios::sync_with_stdio(false);\n  cin.tie(nullptr);\n  cout << "Ready for CP!\\n";\n  return 0;\n}\n',
            },
          ],
        },
      },
    });
  }

  console.log('Seed complete! Demo login: student@codevault.dev / password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
