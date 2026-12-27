import { memo, useLayoutEffect, useRef, type RefObject } from 'react';
import type { Article } from '../../data/portfolioData';
import { useRowKeys } from '../hooks/useRowKeys';
import { AdminMotionGroup } from './AdminMotionGroup';

type Table = NonNullable<Article['content']['sections'][number]['table']>;
type RowChange = (index: number, value: string[] | null) => void;

// Editing a cell should reconcile only that row, even in a 200 × 50 table.
const TableRow = memo(function TableRow({ row, index, columns, change }: {
  row: string[]; index: number; columns: number[]; change: RefObject<RowChange | null>;
}) {
  return <AdminMotionGroup as="tr">
    {columns.map((key, column) => <td key={key}>
      <input className="admin-input" aria-label={`单元格 ${index + 1}, ${column + 1}`} value={row[column] || ''}
        onChange={event => change.current?.(index, columns.map((_, c) => c === column ? event.target.value : row[c] || ''))} />
    </td>)}
    <td key="actions"><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
      onClick={() => change.current?.(index, null)}>删除行 {index + 1}</button></td>
  </AdminMotionGroup>;
});

export function ArticleTableEditor({ table, onChange }: {
  table: Table | undefined;
  onChange: (table: Table | undefined) => void;
}) {
  const columns = useRowKeys(table?.headers.length ?? 0);
  const rows = useRowKeys(table?.rows.length ?? 0);
  const change = useRef<RowChange | null>(null);
  useLayoutEffect(() => {
    change.current = (index, value) => {
      if (!table) return;
      if (value === null) rows.remove(index);
      onChange({ ...table, rows: value === null ? table.rows.filter((_, i) => i !== index)
        : table.rows.map((current, i) => i === index ? value : current) });
    };
  });
  return <AdminMotionGroup>
    {!table ? <button key="add" type="button" className="admin-btn admin-btn-secondary admin-btn-sm"
      onClick={() => onChange({ headers: ['', ''], rows: [['', '']] })}>添加表格</button> :
    <fieldset key="table" className="admin-section-block">
    <legend>表格内容</legend>
    <div className="admin-table-container">
      <table className="admin-table"><thead><AdminMotionGroup as="tr">
        {table.headers.map((header, column) => <th key={columns.keys[column]}>
          <input className="admin-input" aria-label={`表头 ${column + 1}`} value={header}
            onChange={e => onChange({ ...table, headers: table.headers.map((h, c) => c === column ? e.target.value : h) })} />
          <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={table.headers.length === 1}
            onClick={() => {
              columns.remove(column);
              onChange({ headers: table.headers.filter((_, c) => c !== column), rows: table.rows.map(row => row.filter((_, c) => c !== column)) });
            }}>删除列 {column + 1}</button>
        </th>)}<th key="actions">操作</th>
      </AdminMotionGroup></thead><AdminMotionGroup as="tbody">
        {table.rows.map((row, index) => <TableRow key={rows.keys[index]} row={row}
          index={index} columns={columns.keys} change={change} />)}
      </AdminMotionGroup></table>
    </div>
    <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => {
      columns.insert();
      onChange({ headers: [...table.headers, ''], rows: table.rows.map(row => [...row, '']) });
    }}>新增列</button>
    <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => {
      rows.insert();
      onChange({ ...table, rows: [...table.rows, table.headers.map(() => '')] });
    }}>新增行</button>
    <button type="button" className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => onChange(undefined)}>移除表格</button>
    </fieldset>}
  </AdminMotionGroup>;
}
