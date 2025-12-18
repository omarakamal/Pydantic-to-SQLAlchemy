#!/usr/bin/env python3
"""
Simple AST-based SQLAlchemy -> Pydantic generator (MVP).

Reads a Python class snippet from stdin and prints a Pydantic model to stdout.

Limitations (MVP):
- Only handles assignments like: name = Column(String, nullable=False)
- Only maps common types (Integer, String, Float, Boolean, DateTime, Date, Time)
- Does not handle relationships (ForeignKey, relationship) in MVP
- Assumes the selected snippet is syntactically valid Python (a class or class with imports)
"""

import ast
import sys
from typing import Optional

SQLALCHEMY_TYPE_MAP = {
    'Integer': 'int',
    'SmallInteger': 'int',
    'BigInteger': 'int',
    'String': 'str',
    'Text': 'str',
    'Float': 'float',
    'Numeric': 'float',
    'Boolean': 'bool',
    'DateTime': 'datetime.datetime',
    'Date': 'datetime.date',
    'Time': 'datetime.time',
}

def get_name(node):
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return node.attr
    return None

def map_column(assign_target_name: str, value: ast.AST) -> Optional[str]:
    # expect value to be a Call to Column(...)
    if not isinstance(value, ast.Call):
        return None
    funcname = get_name(value.func)
    if funcname != 'Column':
        return None

    # default py type
    py_type = 'Any'

    # find first positional arg type
    for arg in value.args:
        name = get_name(arg)
        if name and name in SQLALCHEMY_TYPE_MAP:
            py_type = SQLALCHEMY_TYPE_MAP[name]
            break

    # examine keywords for nullable
    nullable = True
    for kw in value.keywords:
        if kw.arg == 'nullable':
            if isinstance(kw.value, ast.Constant):
                nullable = bool(kw.value.value)

    # decide annotation and default
    if nullable:
        annotation = f'Optional[{py_type}]'
        default = 'None'
    else:
        annotation = py_type
        default = '...'

    return f'    {assign_target_name}: {annotation} = {default}'

def generate_model_from_class(node: ast.ClassDef) -> str:
    model_name = node.name + 'Schema'
    lines = [f'class {model_name}(BaseModel):']
    added = False

    for stmt in node.body:
        if isinstance(stmt, ast.Assign):
            # only single target assignments like 'x = ...'
            if len(stmt.targets) != 1:
                continue
            t = stmt.targets[0]
            if isinstance(t, ast.Name):
                fname = t.id
                mapped = map_column(fname, stmt.value)
                if mapped:
                    lines.append(mapped)
                    added = True

    if not added:
        lines.append('    pass')

    return '\n'.join(lines)

def main():
    text = sys.stdin.read()
    try:
        tree = ast.parse(text)
    except SyntaxError as e:
        print(f'# SyntaxError parsing input: {e}', file=sys.stderr)
        sys.exit(2)

    # find the first class and generate a model
    for node in tree.body:
        if isinstance(node, ast.ClassDef):
            header = 'from pydantic import BaseModel\nfrom typing import Optional, Any\nimport datetime\n\n'
            model = generate_model_from_class(node)
            print(header + model)
            return

    print('# No class found in input', file=sys.stderr)
    sys.exit(3)

if __name__ == '__main__':
    main()
