const expressionDisplay = document.querySelector("#expression");
const resultDisplay = document.querySelector("#result");
const statusDisplay = document.querySelector("#status");
const angleModeButton = document.querySelector("#angle-mode");
const copyResultButton = document.querySelector("#copy-result");
const keypad = document.querySelector(".keypad");

let expression = "";
let lastAnswer = 0;
let angleMode = "DEG";
let justCalculated = false;

const functions = new Set([
    "sin", "cos", "tan", "asin", "acos", "atan",
    "ln", "log", "sqrt", "abs", "floor", "ceil", "round", "exp"
]);

function tokenize(source) {
    const tokens = [];
    let index = 0;

    while (index < source.length) {
        const char = source[index];
        if (/\s/.test(char)) {
            index++;
            continue;
        }

        const number = source.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
        if (number) {
            const value = Number(number[0]);
            if (!Number.isFinite(value)) {
                throw new Error("Number is out of range");
            }
            tokens.push({ type: "number", value });
            index += number[0].length;
            continue;
        }

        const word = source.slice(index).match(/^[a-z]+/i);
        if (word) {
            const name = word[0].toLowerCase();
            if (name === "pi") {
                tokens.push({ type: "constant", value: Math.PI });
            } else if (name === "e") {
                tokens.push({ type: "constant", value: Math.E });
            } else if (name === "ans") {
                tokens.push({ type: "constant", value: lastAnswer });
            } else if (functions.has(name)) {
                tokens.push({ type: "function", value: name });
            } else {
                throw new Error("Unknown function or value");
            }
            index += word[0].length;
            continue;
        }

        if (char === "π") {
            tokens.push({ type: "constant", value: Math.PI });
        } else if (char === "×" || char === "*") {
            tokens.push({ type: "operator", value: "*" });
        } else if (char === "÷" || char === "/") {
            tokens.push({ type: "operator", value: "/" });
        } else if ("+-^%!()".includes(char)) {
            const type = char === "(" || char === ")" ? "paren" :
                char === "!" || char === "%" ? "postfix" : "operator";
            tokens.push({ type, value: char });
        } else {
            throw new Error("Invalid character");
        }
        index++;
    }

    return addImplicitMultiplication(tokens);
}

function addImplicitMultiplication(tokens) {
    const result = [];
    const canEndValue = (token) =>
        token.type === "number" ||
        token.type === "constant" ||
        (token.type === "paren" && token.value === ")") ||
        (token.type === "postfix" && (token.value === "!" || token.value === "%"));
    const canStartValue = (token) =>
        token.type === "number" ||
        token.type === "constant" ||
        token.type === "function" ||
        (token.type === "paren" && token.value === "(");

    for (const token of tokens) {
        const previous = result[result.length - 1];
        if (previous && canEndValue(previous) && canStartValue(token)) {
            result.push({ type: "operator", value: "*" });
        }
        result.push(token);
    }
    return result;
}

function parse(source) {
    const tokens = tokenize(source);
    let cursor = 0;
    const peek = () => tokens[cursor];
    const take = () => tokens[cursor++];

    function parseExpression(minBindingPower = 0) {
        const token = take();
        if (!token) {
            throw new Error("Enter an expression");
        }

        let left;
        if (token.type === "number" || token.type === "constant") {
            left = token.value;
        } else if (token.type === "operator" && (token.value === "+" || token.value === "-")) {
            const operand = parseExpression(25);
            left = token.value === "-" ? -operand : operand;
        } else if (token.type === "paren" && token.value === "(") {
            left = parseExpression(0);
            if (!peek() || peek().type !== "paren" || peek().value !== ")") {
                throw new Error("Missing closing parenthesis");
            }
            take();
        } else if (token.type === "function") {
            if (!peek() || peek().type !== "paren" || peek().value !== "(") {
                throw new Error("Use parentheses after a function");
            }
            take();
            const argument = parseExpression(0);
            if (!peek() || peek().type !== "paren" || peek().value !== ")") {
                throw new Error("Missing closing parenthesis");
            }
            take();
            left = applyFunction(token.value, argument);
        } else {
            throw new Error("Check the expression");
        }

        while (peek()) {
            const next = peek();
            if (next.type === "postfix") {
                if (40 < minBindingPower) {
                    break;
                }
                take();
                left = next.value === "!" ? factorial(left) : left / 100;
                continue;
            }

            if (next.type !== "operator") {
                break;
            }

            const bindingPower = next.value === "+" || next.value === "-" ? 10 :
                next.value === "*" || next.value === "/" ? 20 : 30;
            if (bindingPower < minBindingPower) {
                break;
            }
            take();
            const right = parseExpression(next.value === "^" ? bindingPower : bindingPower + 1);
            if (next.value === "+") left += right;
            else if (next.value === "-") left -= right;
            else if (next.value === "*") left *= right;
            else if (next.value === "/") {
                if (right === 0) throw new Error("Cannot divide by zero");
                left /= right;
            } else if (next.value === "^") left = Math.pow(left, right);
        }

        if (!Number.isFinite(left)) {
            throw new Error("Result is outside the supported range");
        }
        return left;
    }

    if (tokens.length === 0) {
        throw new Error("Enter an expression");
    }
    const value = parseExpression();
    if (cursor !== tokens.length) {
        const token = peek();
        if (token && token.type === "paren" && token.value === ")") {
            throw new Error("Extra closing parenthesis");
        }
        throw new Error("Check the expression");
    }
    return value;
}

function factorial(value) {
    if (!Number.isInteger(value) || value < 0) {
        throw new Error("Factorial needs a non-negative integer");
    }
    if (value > 170) {
        throw new Error("Factorial is too large");
    }
    let result = 1;
    for (let number = 2; number <= value; number++) {
        result *= number;
    }
    return result;
}

function applyFunction(name, value) {
    const radians = angleMode === "DEG" ? value * Math.PI / 180 : value;
    let result;
    if (name === "sin") result = Math.sin(radians);
    else if (name === "cos") result = Math.cos(radians);
    else if (name === "tan") {
        if (Math.abs(Math.cos(radians)) < 1e-14) throw new Error("Tangent is undefined here");
        result = Math.tan(radians);
    } else if (name === "asin") {
        if (value < -1 || value > 1) throw new Error("sin⁻¹ input must be from −1 to 1");
        result = Math.asin(value);
        if (angleMode === "DEG") result *= 180 / Math.PI;
    } else if (name === "acos") {
        if (value < -1 || value > 1) throw new Error("cos⁻¹ input must be from −1 to 1");
        result = Math.acos(value);
        if (angleMode === "DEG") result *= 180 / Math.PI;
    } else if (name === "atan") {
        result = Math.atan(value);
        if (angleMode === "DEG") result *= 180 / Math.PI;
    } else if (name === "ln") {
        if (value <= 0) throw new Error("ln input must be greater than zero");
        result = Math.log(value);
    } else if (name === "log") {
        if (value <= 0) throw new Error("log input must be greater than zero");
        result = Math.log10(value);
    } else if (name === "sqrt") {
        if (value < 0) throw new Error("Square root needs a non-negative number");
        result = Math.sqrt(value);
    } else if (name === "abs") result = Math.abs(value);
    else if (name === "floor") result = Math.floor(value);
    else if (name === "ceil") result = Math.ceil(value);
    else if (name === "round") result = Math.round(value);
    else if (name === "exp") result = Math.exp(value);
    else throw new Error("Unknown function");

    if (!Number.isFinite(result)) {
        throw new Error("Result is outside the supported range");
    }
    return result;
}

function formatNumber(value) {
    if (Object.is(value, -0)) value = 0;
    return Number(value.toPrecision(12)).toString();
}

function render() {
    expressionDisplay.textContent = expression || "";
}

function toggleSign() {
    if (!expression) {
        expression = "-";
        return;
    }

    const numberMatch = expression.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i);
    if (numberMatch) {
        const start = numberMatch.index;
        const signIndex = start - 1;
        if (expression[signIndex] === "-" && (
            signIndex === 0 || /[+\-*/^(]/.test(expression[signIndex - 1])
        )) {
            expression = expression.slice(0, signIndex) + expression.slice(start);
        } else if (expression[signIndex] === "-") {
            expression = expression.slice(0, signIndex) + "+" + expression.slice(start);
        } else {
            expression = expression.slice(0, start) + "-" + expression.slice(start);
        }
        return;
    }

    if (expression.startsWith("-(") && expression.endsWith(")")) {
        expression = expression.slice(2, -1);
    } else {
        expression = `-(${expression})`;
    }
}

function showError(message) {
    resultDisplay.textContent = message;
    resultDisplay.classList.add("error");
    statusDisplay.textContent = "";
}

function appendValue(value, action) {
    if (justCalculated && (action === "function" || action === "constant" ||
        /^[0-9.]$/.test(value) || value === "Ans")) {
        expression = "";
    }
    if (justCalculated && !/^[0-9.]$/.test(value) && action !== "function" && action !== "constant") {
        expression = formatNumber(lastAnswer);
    }
    justCalculated = false;

    if (value === "±") {
        toggleSign();
    } else if (value === "1/") {
        expression = `1/(${expression || "Ans"})`;
    } else if (value === "^2") {
        expression += "^2";
    } else {
        expression += value;
    }

    resultDisplay.classList.remove("error");
    resultDisplay.textContent = expression ? "…" : "0";
    statusDisplay.textContent = "";
    render();
}

function calculate() {
    try {
        const value = parse(expression);
        lastAnswer = value;
        resultDisplay.textContent = formatNumber(value);
        resultDisplay.classList.remove("error");
        statusDisplay.textContent = "";
        justCalculated = true;
    } catch (error) {
        showError(error instanceof Error ? error.message : "Unable to calculate");
        justCalculated = false;
    }
}

keypad.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const { action, value } = button.dataset;
    if (action === "clear") {
        expression = "";
        justCalculated = false;
        resultDisplay.textContent = "0";
        resultDisplay.classList.remove("error");
        statusDisplay.textContent = "";
        render();
    } else if (action === "delete") {
        if (justCalculated) {
            expression = "";
            justCalculated = false;
        } else {
            expression = expression.slice(0, -1);
        }
        resultDisplay.classList.remove("error");
        resultDisplay.textContent = expression ? "…" : "0";
        statusDisplay.textContent = "";
        render();
    } else if (action === "equals") {
        calculate();
    } else if (action === "function") {
        appendValue(value, "function");
    } else if (action === "constant") {
        appendValue(value, "constant");
    } else {
        appendValue(value, "append");
    }
});

angleModeButton.addEventListener("click", () => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";
    angleModeButton.textContent = angleMode;
    angleModeButton.setAttribute("aria-label", `Angle mode: ${angleMode === "DEG" ? "degrees" : "radians"}`);
});

copyResultButton.addEventListener("click", async () => {
    const value = resultDisplay.textContent;
    if (resultDisplay.classList.contains("error") || value === "…" || !justCalculated) {
        statusDisplay.textContent = "Calculate a result first";
        return;
    }
    try {
        await navigator.clipboard.writeText(value);
        statusDisplay.textContent = "Result copied";
    } catch {
        statusDisplay.textContent = "Copy is unavailable in this browser";
    }
});

document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "Enter" || event.key === "=") {
        event.preventDefault();
        calculate();
    } else if (event.key === "Escape") {
        expression = "";
        justCalculated = false;
        resultDisplay.textContent = "0";
        resultDisplay.classList.remove("error");
        statusDisplay.textContent = "";
        render();
    } else if (event.key === "Backspace") {
        event.preventDefault();
        expression = expression.slice(0, -1);
        justCalculated = false;
        resultDisplay.classList.remove("error");
        resultDisplay.textContent = expression ? "…" : "0";
        render();
    } else if (/^[0-9a-z.+\-*/^()%!π×÷±]$/i.test(event.key)) {
        appendValue(event.key, "append");
    }
});
