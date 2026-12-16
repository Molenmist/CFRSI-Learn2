// Original quiz and assessment content.
// answer: MULTIPLE_CHOICE -> option index; TRUE_FALSE -> boolean; FILL_BLANK / OUTPUT_PREDICTION -> accepted strings.
const mc = (prompt, options, answer, explanation, extra = {}) => ({ type: 'MULTIPLE_CHOICE', prompt, options, answer, explanation, ...extra });
const tf = (prompt, answer, explanation, extra = {}) => ({ type: 'TRUE_FALSE', prompt, answer, explanation, ...extra });
const fb = (prompt, answer, explanation, extra = {}) => ({ type: 'FILL_BLANK', prompt, answer, explanation, ...extra });
const out = (prompt, codeSnippet, answer, explanation, extra = {}) => ({ type: 'OUTPUT_PREDICTION', prompt, codeSnippet, answer, explanation, ...extra });

export const quizzes = [
  {
    slug: 'html-css-basics-check', title: 'HTML & CSS Basics Check', kind: 'QUIZ', topic: 'Web development',
    description: 'Six quick questions on semantic HTML, the box model and CSS selectors. No time limit and unlimited retakes.',
    timeLimitSec: null, passMarkPercent: 70, maxAttempts: null, shuffleQuestions: true,
    questions: [
      mc('Which element should wrap the main, unique content of a page?', ['<main>', '<div>', '<span>', '<footer>'], 0, '`<main>` is the landmark for the primary content. Screen readers can jump straight to it. A `<div>` has no meaning of its own.'),
      tf('An ID selector (`#title`) beats a class selector (`.title`) when both set the same property on an element.', true, 'Specificity ranks inline styles, then IDs, then classes and attributes, then element names. An ID is more specific than a class.'),
      fb('Which CSS property controls the space between an element\'s content and its border? (one word)', ['padding'], '`padding` sits inside the border. `margin` is the space outside it.'),
      out('What colour is the paragraph text? Answer with one colour word.', '<p class="a b">Hello</p>\n\n.a { color: red; }\n.b { color: blue; }', ['blue'], 'Both selectors have the same specificity, so the rule that appears **later** in the stylesheet wins. The `.b` rule is later, so the text is blue.'),
      mc('Which `display` value lays children out in rows and columns at the same time?', ['block', 'inline', 'grid', 'none'], 2, 'CSS Grid is two-dimensional. Flexbox is one-dimensional (a row or a column).'),
      tf('The `alt` attribute is optional for images that carry meaning.', false, 'Informative images need a text alternative so people using screen readers get the same information. Only purely decorative images should have an empty `alt=""`.'),
    ],
  },
  {
    slug: 'javascript-basics-check', title: 'JavaScript Basics Check', kind: 'QUIZ', topic: 'Programming',
    description: 'Eight questions on core JavaScript. You have 8 minutes and up to 3 attempts. The pass mark is 70%.',
    timeLimitSec: 480, passMarkPercent: 70, maxAttempts: 3, shuffleQuestions: true,
    questions: [
      mc('What does `typeof null` return?', ['"null"', '"object"', '"undefined"', '"number"'], 1, 'It returns `"object"`. This is a historical quirk of the language that was never changed.'),
      tf('Declaring an object with `const` prevents you from changing its properties.', false, '`const` stops the **variable** from being reassigned. The object it points to can still be mutated. Use `Object.freeze` to block property changes.'),
      fb('Which array method adds an element to the end of an array? (method name only)', ['push', 'push()', '.push', '.push()'], '`push` appends to the end and returns the new length. `unshift` adds to the start.'),
      out('What does this program print?', "console.log([1, 2, 3].map(n => n * 2).join('-'));", ['2-4-6'], '`map` doubles every element giving `[2, 4, 6]`, and `join(\'-\')` glues them with dashes.'),
      out('What does this program print? (`true` or `false`)', 'console.log(0.1 + 0.2 === 0.3);', ['false'], 'Decimal fractions such as 0.1 cannot be stored exactly in binary floating point, so the sum is `0.30000000000000004`.'),
      mc('What does `Array.prototype.filter` return?', ['The first matching element', 'A new array of the matching elements', 'The original array, modified', 'A boolean'], 1, '`filter` never changes the original array. It returns a new array with the elements for which the callback returned a truthy value.'),
      tf('`===` compares two values without converting their types first.', true, 'Strict equality requires the same type and value. `==` may coerce types, which causes surprising results like `0 == ""`.'),
      mc('Which keyword declares a block-scoped variable that can be reassigned?', ['var', 'let', 'const', 'static'], 1, '`let` is block-scoped and reassignable. `const` is block-scoped but not reassignable. `var` is function-scoped.'),
    ],
  },
  {
    slug: 'programming-fundamentals-assessment', title: 'Programming Fundamentals Assessment', kind: 'ASSESSMENT', topic: 'Programming',
    description: 'A 12-question timed assessment across web basics, JavaScript and data structures. You get a score per section and a skill breakdown. 20 minutes, 3 attempts, 60% to pass. Switching browser tabs is counted and shown in your report; it is not penalised.',
    timeLimitSec: 1200, passMarkPercent: 60, maxAttempts: 3, shuffleQuestions: true,
    questions: [
      mc('Which tag is the best choice for the site navigation links?', ['<nav>', '<ul>', '<aside>', '<header>'], 0, '`<nav>` is the landmark for major navigation blocks.', { section: 'Web basics', skill: 'HTML' }),
      fb('Which CSS property changes the space **outside** an element\'s border? (one word)', ['margin'], '`margin` is outside the border; `padding` is inside it.', { section: 'Web basics', skill: 'CSS' }),
      tf('A flex container lays its items out in a row by default.', true, '`flex-direction` defaults to `row`.', { section: 'Web basics', skill: 'CSS' }),
      mc('Which attribute makes a link open in a new tab?', ['rel="tab"', 'target="_blank"', 'new="true"', 'open="tab"'], 1, '`target="_blank"` opens a new browsing context. Add `rel="noopener"` for safety.', { section: 'Web basics', skill: 'HTML' }),
      out('What does this print?', "console.log(typeof [], Array.isArray([]));", ['object true'], 'Arrays are objects, so `typeof []` is `"object"`. `Array.isArray` is the reliable test.', { section: 'JavaScript', skill: 'JavaScript' }),
      mc('What is the value of `"5" + 3` in JavaScript?', ['8', '"53"', 'NaN', 'TypeError'], 1, 'With a string operand `+` concatenates, so the result is the string `"53"`.', { section: 'JavaScript', skill: 'JavaScript' }),
      tf('A function declared with `function` can be called before the line where it is declared.', true, 'Function declarations are hoisted with their bodies, so they can be used earlier in the same scope.', { section: 'JavaScript', skill: 'JavaScript' }),
      fb('Which array method returns a new array containing only the items that pass a test? (method name)', ['filter', 'filter()', '.filter', '.filter()'], '`filter` keeps items for which the callback is truthy.', { section: 'JavaScript', skill: 'JavaScript' }),
      mc('What is the time complexity of binary search on a sorted array of n items?', ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], 1, 'Each step halves the remaining range, so about log₂ n steps are needed.', { section: 'Data structures', skill: 'Complexity' }),
      tf('A stack removes the element that was added most recently first.', true, 'A stack is last-in, first-out (LIFO).', { section: 'Data structures', skill: 'Stacks and queues' }),
      out('What does this Python program print?', 'print(len({1, 2, 2, 3}))', ['3'], 'A set stores each value once, so `{1, 2, 2, 3}` has three elements.', { section: 'Data structures', skill: 'Hashing' }),
      mc('What is the average cost of looking up a key in a hash map?', ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], 0, 'Hashing jumps straight to the key\'s slot, so lookups are O(1) on average.', { section: 'Data structures', skill: 'Hashing' }),
    ],
  },
];
