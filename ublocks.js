function resolveAllBlocks(){
    
    resolveFor(); 
    resolveIf();

    resolveUB();
    resolveVariables();
}

function makeLoop(condition, template) {
  return new Function('context',`
    let result = "";
    for (${condition}) {

        // Resolve all variables in the template
        let rendered = \`${template}\`.replace(/{{([^}]+)}}/g, (match, varName) => {
            return eval(varName);
        });

        let fr = resolveIfInTemplate(rendered);
        console.log("Rendered in loop: ", fr);
        // We also need to evaluate any UB, IF, or FOR blocks within the rendered template

        result += rendered;
    }
    return result;
  `);
}

function resolveUB() {
    
    const elements = document.querySelectorAll("ub");
    elements.forEach(element => {
        const ub_block = element.textContent.trim();//getAttribute("ub-block");
        const resolvedBlock = eval(ub_block);
        console.log("Resolved UB Block: ", resolvedBlock);
        element.innerHTML = resolvedBlock;

        // element.setAttribute("ub-resolved", "true");
        element.setAttribute("ub-block", ub_block);
    });

}

function rerunUBWithId(id) {
    const element = document.querySelectorAll(`#${id}[ub-block]`)[0];
    
    const ub_block = element.getAttribute("ub-block");
    
    console.log("Resolved UB Block: ", ub_block);

    const resolvedBlock = eval(ub_block);
    
    element.innerHTML = resolvedBlock;

}

function rerunUBWithClass(className) {
    const elements = document.querySelectorAll(`.${className}[ub-block]`);
    elements.forEach(element => {
        const ub_block = element.getAttribute("ub-block");
        console.log("Resolved UB Block: ", ub_block);
        const resolvedBlock = eval(ub_block);
        element.innerHTML = resolvedBlock;
    });
}

/** RESOLVE VARIABLES **/
function resolveVariables() {
    const root = document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
        //console.log(node.textContent);
        node.textContent = node.textContent.replace(/{{(.*?)}}/g, (match, p1) => {
            try {
                const value = eval(p1.trim());
                return value !== undefined ? value : match;
            } catch (e) {
                return match;
            }
        });
    }
}

/** RESOLVE FOR **/




function resolveFor() { 
    const elements = document.querySelectorAll("[for]");

    elements.forEach(el => {
        const condition = el.getAttribute("for");
        const for_block = el.innerHTML;

        const resolvedBlock = makeLoop(condition, for_block)();
        el.innerHTML = resolvedBlock;

        el.removeAttribute("for");
        el.setAttribute("for-resolved", condition);

        el.setAttribute("for-block", for_block);

    });

}

function rerunForWithId(id){
    const element = document.querySelectorAll(`#${id}[for-resolved]`)[0];
    const condition = element.getAttribute("for-resolved");
    const for_block = element.getAttribute("for-block");

    const resolvedBlock = makeLoop(condition, for_block)();
    element.innerHTML = resolvedBlock;
}

function rerunForWithClass(className){
    const elements = document.querySelectorAll(`.${className}[for-resolved]`);
    elements.forEach(element => {
        const condition = element.getAttribute("for-resolved");
        const for_block = element.getAttribute("for-block");

        const resolvedBlock = makeLoop(condition, for_block)();
        element.innerHTML = resolvedBlock;
    });
}
/** RESOLVE IF **/

function resolveIf() {
    
    const elements = document.querySelectorAll("[if]");

    elements.forEach(el => {
        const expr = el.getAttribute("if");
        const result = eval(expr);
        
        if (result) {
            el.style.display = "";
        } else {
            el.style.display = "none";
        }

        el.removeAttribute("if");
        el.setAttribute("if-resolved", expr);

        //console.log(expr + " | " + result);
    });

}

function rerunIfWithId(id) {
    const element = document.querySelectorAll(`#${id}[if-resolved]`)[0];
    const expr = element.getAttribute("if-resolved");
    const result = eval(expr);

    if (result) {
        element.style.display = "";
    } else {
        element.style.display = "none";
    }
}

function rerunIfWithClass(className) {
    const elements = document.querySelectorAll(`.${className}[if-resolved]`);
    elements.forEach(element => {
        const expr = element.getAttribute("if-resolved");
        const result = eval(expr);

        if (result) {
            element.style.display = "";
        } else {
            element.style.display = "none";
        }
    });
}

function resolveIfInTemplate(htmlString) {
    const container = document.createElement("div");
    container.innerHTML = htmlString;

    console.log("QS: ", container);
    const elements = container.querySelectorAll("[if]");

    elements.forEach(el => {
        const expr = el.getAttribute("if");
        const result = eval(expr);
        
        if (result) {
            el.style.display = "";
        } else {
            el.style.display = "none";
        }

        el.removeAttribute("if");
        el.setAttribute("if-resolved", expr);

        //console.log(expr + " | " + result);
    });

    return htmlString;

}