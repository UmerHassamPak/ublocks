document.addEventListener("DOMContentLoaded", () => {
  resolveTree(document.body);
});


function resolveExpression(expr, localScope = {}) {
  return Function(
    "scope",
    `
      with (globalThis) {
        with (scope) {
          return (${expr});
        }
      }
    `
  )(localScope);
}


function resolveIfNode(node, scope) {
  const expr = node.getAttribute("if");

  let result = false;
  try {
    result = !!resolveExpression(expr, scope);
  } catch (e) {
    result = false;
  }

  if (!result) {
    node.remove();
    return false;
  }

  node.removeAttribute("if");
  node.setAttribute("if-resolved", expr);
  return true;
}

async function resolveForNode(node, parentScope = {}) {
  //console.log("List expression:", node.innerHTML);

  // 1️⃣ Evaluate `if` on the for itself first
  if (node.hasAttribute("if")) {
    const ok = resolveIfNode(node, parentScope);
    if (!ok) return;
  }

  const forExpr = node.getAttribute("for");
  const indexVar = node.getAttribute("withIndex");

  let itemVar, list;
  
  // 2️⃣ Handle "from 'URL'" syntax
  const fromMatch = forExpr.match(/^\s*(\w+)\s+from\s+['"](.*)['"]\s*$/);

  if (fromMatch) {
    itemVar = fromMatch[1];
    const url = fromMatch[2];

    try {
      const res = await fetch(url);
      list = await res.json();
    } catch (e) {
      console.error("Failed to fetch JSON for loop:", url, e);
      list = [];
    }
  } else {
    // 3️⃣ Handle normal "item in arrayExpr" syntax
    const inMatch = forExpr.match(/^\s*(\w+)\s+in\s+(.*)\s*$/);

    if (!inMatch) return;

    
    itemVar = inMatch[1];
    const listExpr = inMatch[2];

    list = resolveExpression(listExpr, parentScope);

  }

  if (!Array.isArray(list)) list = [];

  // 4️⃣ Apply optional attributes: filter, sort, offset, limit
  // const filterExpr = node.getAttribute("withFilter");
  // const sortExpr = node.getAttribute("withSort");
  // const offsetVal = parseInt(node.getAttribute("withOffset")) || 0;
  // const limitVal = parseInt(node.getAttribute("withLimit")) || undefined;

  // 🔹 Filter
  // if (filterExpr) {
  //   list = list.filter(item =>
  //     resolveExpression(filterExpr, { ...parentScope, [itemVar]: item })
  //   );
  // }

  // // 🔹 Sort
  // if (sortExpr) {
  //   list = [...list].sort((a, b) =>
  //     resolveExpression(sortExpr, { ...parentScope, [itemVar]: a, __b: b })
  //   );
  // }

  // // 🔹 Offset
  // if (offsetVal > 0) {
  //   list = list.slice(offsetVal);
  // }

  // // 🔹 Limit
  // if (limitVal !== undefined) {
  //   list = list.slice(0, limitVal);
  // }

  const template = node.innerHTML;
  let output = "";
  
  // 5️⃣ Iterate over the final list
  for (let index = 0; index < list.length; index++) {
    const item = list[index];

    const localScope = {
      ...parentScope,
      [itemVar]: item,
      ...(indexVar ? { [indexVar]: index } : {})
    };

    const wrapper = document.createElement("div");
    wrapper.innerHTML = template;

    // 🔁 Recursively resolve nested blocks
    await resolveTree(wrapper, localScope);

    // 🔹 Resolve {{ }} in this iteration
    resolveVariablesInNode(wrapper, localScope);

    output += wrapper.innerHTML;
  }

  // 6️⃣ Save original template & mark resolved
  node.setAttribute("for-resolved", forExpr);
  node.setAttribute("for-block", template.trim());

  // 7️⃣ Remove attributes that were processed
  node.removeAttribute("for");
  node.removeAttribute("withIndex");
  node.removeAttribute("withFilter");
  node.removeAttribute("withSort");
  node.removeAttribute("withOffset");
  node.removeAttribute("withLimit");

  node.innerHTML = output;
}

// async function resolveForNode(node, parentScope = {}) {
//   // If the for itself has an if, evaluate it FIRST
//   if (node.hasAttribute("if")) {
//     const ok = resolveIfNode(node, parentScope);
//     if (!ok) return;
//   }

//   const forExpr = node.getAttribute("for");
//   const indexVar = node.getAttribute("withIndex");

//   let itemVar, list;

//   // Check if it's "from 'URL'"
//   const fromMatch = forExpr.match(/^\s*(\w+)\s+from\s+['"](.*)['"]\s*$/);
//   if (fromMatch) {
//     itemVar = fromMatch[1];
//     const url = fromMatch[2];

//     try {
//       const res = await fetch(url);
//       list = await res.json();
//     } catch (e) {
//       console.error("Failed to fetch JSON for loop:", url, e);
//       list = [];
//     }
//   } else {
//     // normal "item in arrayExpr"
//     const inMatch = forExpr.match(/^\s*(\w+)\s+in\s+(.*)\s*$/);
//     if (!inMatch) return;

//     itemVar = inMatch[1];
//     const listExpr = inMatch[2];
//     list = resolveExpression(listExpr, parentScope);
//   }

//   if (!Array.isArray(list)) return;

//   const template = node.innerHTML;
//   let output = "";

//   for (let index = 0; index < list.length; index++) {
//     const item = list[index];

//     const localScope = {
//       ...parentScope,
//       [itemVar]: item,
//       ...(indexVar ? { [indexVar]: index } : {})
//     };

//     const wrapper = document.createElement("div");
//     wrapper.innerHTML = template;

//     // recursive resolve
//     await resolveTree(wrapper, localScope);

//     // finally resolve {{ }} in this iteration
//     resolveVariablesInNode(wrapper, localScope);

//     output += wrapper.innerHTML;
//   }

//   node.setAttribute("for-resolved", forExpr);
//   node.setAttribute("for-block", template.trim());
//   node.removeAttribute("for");
//   node.removeAttribute("withIndex");

//   node.innerHTML = output;
// }



function resolveVariablesInNode(root, scope) {
  // 1️⃣ Resolve text nodes
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    null,
    false
  );

  let textNode;
  while ((textNode = walker.nextNode())) {
    // HTML interpolation FIRST
    const htmlMatch = textNode.textContent.match(/{{{\s*(.*?)\s*}}}/);

    if (htmlMatch) {
      const expr = htmlMatch[1];

      let html = "";
      try {
        html = resolveExpression(expr, scope) ?? "";
      } catch {}

      // Create real DOM fragment
      const template = document.createElement("template");
      template.innerHTML = html;

      // Replace text node with fragment
      textNode.replaceWith(template.content);
      continue;
    }

    // Then plain text interpolation
    textNode.textContent = textNode.textContent.replace(
      /{{\s*(.*?)\s*}}/g,
      (_, expr) => {
        try {
          return resolveExpression(expr, scope) ?? "";
        } catch {
          return "";
        }
      }
    );
  }

  // 2️⃣ Resolve attributes
  const elements = root.querySelectorAll("*");
  elements.forEach(el => resolveAttributesInNode(el, scope));
}

function resolveAttributesInNode(node, scope) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;

  for (const attr of [...node.attributes]) {
    if (attr.value.includes("{{")) {
      const newValue = attr.value.replace(/{{\s*(.*?)\s*}}/g, (_, expr) => {
        try {
          return resolveExpression(expr, scope) ?? "";
        } catch {
          return "";
        }
      });

      node.setAttribute(attr.name, newValue);
    }
  }
}


async function resolveTree(root, scope = {}) {
  const nodes = Array.from(root.children);

  for (const node of nodes) {
    
    if (node.hasAttribute("for") && !node.hasAttribute("for-resolved")) {
      await resolveForNode(node, scope);
      continue;
    } 
    
    if (node.hasAttribute("if") && !node.hasAttribute("if-resolved")) {
      const ok = resolveIfNode(node, scope);
      if (!ok) continue;
    }

    //resolveVariablesInNode(node, scope)

    // recurse
    await resolveTree(node, scope);

    resolveVariablesInNode(node, scope);
  }
}
