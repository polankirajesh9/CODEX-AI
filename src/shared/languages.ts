export type LanguageId = 'python' | 'c' | 'cpp' | 'java' | 'javascript';

export interface LanguageConfig {
  id: LanguageId;
  name: string;
  version: string;
  judge0Id: number;
  monacoLanguage: string;
  extension: string;
  defaultFileName: string;
  description: string;
  starterCode: string;
}

export const SUPPORTED_LANGUAGES: Record<LanguageId, LanguageConfig> = {
  python: {
    id: 'python',
    name: 'Python',
    version: '3.12.5',
    judge0Id: 100,
    monacoLanguage: 'python',
    extension: 'py',
    defaultFileName: 'main.py',
    description: 'General-purpose scripting, algorithms, data processing, and AI workflows.',
    starterCode: `def fibonacci(n: int) -> list[int]:
    if n <= 0:
        return []
    seq = [0, 1]
    while len(seq) < n:
        seq.append(seq[-1] + seq[-2])
    return seq[:n]


if __name__ == "__main__":
    count = 10
    result = fibonacci(count)
    print(f"Fibonacci sequence ({count} terms):", result)
`,
  },
  c: {
    id: 'c',
    name: 'C',
    version: 'GCC 14.1.0',
    judge0Id: 103,
    monacoLanguage: 'c',
    extension: 'c',
    defaultFileName: 'main.c',
    description: 'Low-level systems programming, memory control, and high-performance routines.',
    starterCode: `#include <stdio.h>

int main(void) {
    int n = 10;
    long long a = 0, b = 1;

    printf("Fibonacci sequence (%d terms): ", n);
    for (int i = 0; i < n; i++) {
        printf("%lld%s", a, (i < n - 1) ? ", " : "\\n");
        long long next = a + b;
        a = b;
        b = next;
    }

    return 0;
}
`,
  },
  cpp: {
    id: 'cpp',
    name: 'C++',
    version: 'GCC 14.1.0',
    judge0Id: 105,
    monacoLanguage: 'cpp',
    extension: 'cpp',
    defaultFileName: 'main.cpp',
    description: 'Competitive programming, STL containers, and performance-critical software.',
    starterCode: `#include <iostream>
#include <vector>

int main() {
    std::vector<int> values = {10, 20, 30, 40, 50};
    int sum = 0;

    for (int v : values) {
        sum += v;
    }

    std::cout << "Vector sum: " << sum << std::endl;
    std::cout << "Average: " << static_cast<double>(sum) / values.size() << std::endl;
    return 0;
}
`,
  },
  java: {
    id: 'java',
    name: 'Java',
    version: 'JDK 17.0.6',
    judge0Id: 91,
    monacoLanguage: 'java',
    extension: 'java',
    defaultFileName: 'Main.java',
    description: 'Object-oriented enterprise applications and JVM-based services.',
    starterCode: `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] numbers = {5, 2, 9, 1, 7, 3};
        Arrays.sort(numbers);
        System.out.println("Sorted array: " + Arrays.toString(numbers));
    }
}
`,
  },
  javascript: {
    id: 'javascript',
    name: 'JavaScript',
    version: 'Node.js 22.08',
    judge0Id: 102,
    monacoLanguage: 'javascript',
    extension: 'js',
    defaultFileName: 'index.js',
    description: 'Modern ES2024 scripting, async logic, and Node.js runtime execution.',
    starterCode: `function analyzeScores(scores) {
  const total = scores.reduce((acc, val) => acc + val, 0);
  const avg = total / scores.length;
  const max = Math.max(...scores);
  return { count: scores.length, total, average: Number(avg.toFixed(2)), max };
}

const sample = [84, 92, 78, 95, 88];
console.log("Score summary:", JSON.stringify(analyzeScores(sample)));
`,
  },
};

export const LANGUAGE_LIST: LanguageConfig[] = Object.values(SUPPORTED_LANGUAGES);

export function isValidLanguageId(value: unknown): value is LanguageId {
  return typeof value === 'string' && value in SUPPORTED_LANGUAGES;
}
