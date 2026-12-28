import { useMemo, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { Department, Staff } from '../domain/index.js';
import { DepartmentBoardView } from './DepartmentBoardView.js';
import { DepartmentsProvider } from './departments.js';
import { StaffListView } from './StaffListView.js';

/** 部署と名簿を持って、画面からの操作をそのまま当てる（feature 層の代わり） */
const Harness = () => {
  const [departments, setDepartments] = useState([
    Department.create({ id: 'd1', name: '8A病棟' }),
    Department.create({ id: 'd2', name: '外来' }),
  ]);
  const [staffList, setStaffList] = useState([
    new Staff({ id: 'a', name: '相田', departmentId: 'd1' }),
    new Staff({ id: 'b', name: '井上', departmentId: 'd1' }),
    new Staff({ id: 'c', name: '上田' }),
  ]);
  const rename = (id: string, name: string) =>
    setDepartments((list) => list.map((d) => (d.id === id ? d.rename(name) : d)));
  const lookup = useMemo(
    () => ({ list: departments, nameOf: (id: string) => Department.resolve(departments, id).name, rename }),
    [departments]
  );
  return (
    <DepartmentsProvider value={lookup}>
      <DepartmentBoardView
        staffList={staffList}
        departments={departments}
        onAssign={(staffId, departmentId) =>
          setStaffList((list) => list.map((s) => (s.id === staffId ? s.changeDepartment(departmentId) : s)))
        }
        onAdd={(name) => setDepartments((list) => [...list, Department.create({ id: `new-${list.length}`, name })])}
        onRemove={(id) => setDepartments((list) => list.filter((d) => d.id !== id))}
      />
      <StaffListView staffList={staffList} onCreate={() => undefined} />
    </DepartmentsProvider>
  );
};

const radio = (name: string) => screen.getByRole('radio', { name }) as HTMLInputElement;

describe('DepartmentBoardView（部署と所属）', () => {
  test('★ 所属は排他：別の部署を選ぶと、前の部署からは外れる', () => {
    render(<Harness />);
    expect(radio('相田：8A病棟').checked).toBe(true);
    expect(radio('上田：未所属').checked).toBe(true);

    fireEvent.click(radio('相田：外来'));
    expect(radio('相田：外来').checked).toBe(true);
    expect(radio('相田：8A病棟').checked).toBe(false);
    expect(radio('相田：未所属').checked).toBe(false);
  });

  test('★ 部署の名前を直すと、所属する全員の表示が変わる（スタッフには触らない）', () => {
    render(<Harness />);
    fireEvent.doubleClick(screen.getAllByText('8A病棟')[0]);
    const input = screen.getByLabelText('部署の名前');
    fireEvent.change(input, { target: { value: '8B病棟' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.queryByText('8A病棟')).toBeNull();
    // 見出し 1 つ ＋ 名簿の相田・井上の 2 人 ＋ 名簿の「部署」の選択肢
    expect(screen.getAllByText('8B病棟')).toHaveLength(4);
  });

  test('所属している人がいる部署は消せない。空になれば消せる', () => {
    render(<Harness />);
    expect(screen.getByRole('button', { name: '8A病棟を削除' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: '外来を削除' }));
    expect(screen.queryByRole('radio', { name: '相田：外来' })).toBeNull();
  });

  test('部署を足すと列が増える', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('新しい部署の名前'), { target: { value: '手術室' } });
    fireEvent.click(screen.getByRole('button', { name: '＋ 部署を追加' }));
    fireEvent.click(radio('上田：手術室'));
    expect(radio('上田：手術室').checked).toBe(true);
  });
});
