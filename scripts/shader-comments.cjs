// Webpack step (next.config.mjs, client build only, a short list of files; Dec 25 2026): takes whole-line `//` comments out of a source file. The minifier drops comments from code but not from
// shader text, which is a string: the player's shader alone shipped 63 such lines in the first download. The sources keep them. A line with a backtick stays (it may close the string); lines are emptied, not
// removed, so line numbers hold. A comment never changes a shader, so nothing looks different.
module.exports = src => src.replace(/^[ \t]*\/\/[^`\n]*$/gm, '');
