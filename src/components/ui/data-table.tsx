'use client';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export type DataTableColumn<TData> = {
  id: string;
  header: string;
  cell: (row: TData) => ReactNode;
  sortValue?: (row: TData) => string | number;
  canHide?: boolean;
};

type DataTableProps<TData extends { id: string }> = {
  columns: DataTableColumn<TData>[];
  data: TData[];
  searchValue: (row: TData) => string;
  searchPlaceholder?: string;
  toolbarActions?: ReactNode;
  emptyMessage?: string;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
};

export function DataTable<TData extends { id: string }>({
  columns,
  data,
  searchValue,
  searchPlaceholder = 'Search...',
  toolbarActions,
  emptyMessage = 'No results found.',
  defaultPageSize = 10,
  pageSizeOptions = [10, 25, 50],
}: DataTableProps<TData>) {
  const tMessages = useTranslations('DataTable');
  const [search, setSearch] = useState('');
  const [sorting, setSorting] = useState<{
    id: string;
    direction: 'asc' | 'desc';
  } | null>(null);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [pageIndex, setPageIndex] = useState(0);

  const visibleColumns = columns.filter(
    (column) => !hiddenColumns.includes(column.id)
  );
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredData = data.filter((row) =>
    searchValue(row).toLocaleLowerCase().includes(normalizedSearch)
  );
  const sortedColumn = columns.find((column) => column.id === sorting?.id);
  const sortValue = sortedColumn?.sortValue;
  const sortedData =
    sorting && sortValue
      ? [...filteredData].sort((first, second) => {
          const firstValue = sortValue(first);
          const secondValue = sortValue(second);
          const comparison =
            typeof firstValue === 'number' && typeof secondValue === 'number'
              ? firstValue - secondValue
              : String(firstValue).localeCompare(
                  String(secondValue),
                  undefined,
                  { sensitivity: 'base' }
                );
          return sorting.direction === 'asc' ? comparison : -comparison;
        })
      : filteredData;
  const pageCount = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const visiblePageIndex = Math.min(pageIndex, pageCount - 1);
  const pageData = sortedData.slice(
    visiblePageIndex * pageSize,
    (visiblePageIndex + 1) * pageSize
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPageIndex(0);
            }}
            placeholder={searchPlaceholder}
            aria-label={tMessages('searchTable')}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          {toolbarActions}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Columns3 className="size-4" />
                {tMessages('columns')}{' '}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {columns
                .filter((column) => column.canHide !== false)
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={!hiddenColumns.includes(column.id)}
                    disabled={
                      visibleColumns.length === 1 &&
                      !hiddenColumns.includes(column.id)
                    }
                    onCheckedChange={(checked) =>
                      setHiddenColumns((current) =>
                        checked
                          ? current.filter((id) => id !== column.id)
                          : [...current, column.id]
                      )
                    }
                  >
                    {column.header}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b text-left">
              <tr>
                {visibleColumns.map((column) => (
                  <th
                    key={column.id}
                    scope="col"
                    className="h-10 px-3 font-medium"
                    aria-sort={
                      column.sortValue
                        ? sorting?.id === column.id
                          ? sorting.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                        : undefined
                    }
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSorting((current) =>
                            current?.id !== column.id
                              ? { id: column.id, direction: 'asc' }
                              : current.direction === 'asc'
                                ? { id: column.id, direction: 'desc' }
                                : null
                          );
                          setPageIndex(0);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-sm text-left hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        aria-label={tMessages('sortBy', {
                          column: column.header,
                        })}
                      >
                        {column.header}
                        {sorting?.id === column.id ? (
                          sorting.direction === 'asc' ? (
                            <ArrowUp className="size-3.5 text-muted-foreground" />
                          ) : (
                            <ArrowDown className="size-3.5 text-muted-foreground" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3.5 text-muted-foreground" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {pageData.length > 0 ? (
                pageData.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/30">
                    {visibleColumns.map((column) => (
                      <td key={column.id} className="px-3 py-1.5 align-middle">
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={visibleColumns.length}
                    className="h-20 px-3 text-center text-muted-foreground"
                  >
                    {emptyMessage}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">
          {tMessages('rowCount', { count: filteredData.length })}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="whitespace-nowrap text-muted-foreground">
              {tMessages('rowsPerPage')}{' '}
            </span>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => {
                setPageSize(Number(value));
                setPageIndex(0);
              }}
            >
              <SelectTrigger
                size="sm"
                className="w-[4.5rem]"
                aria-label={tMessages('rowsPerPage')}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent side="top">
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <span className="whitespace-nowrap">
            {tMessages('pagination', {
              page: visiblePageIndex + 1,
              pageCount,
            })}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => setPageIndex(visiblePageIndex - 1)}
              disabled={visiblePageIndex === 0}
              aria-label={tMessages('previousPage')}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => setPageIndex(visiblePageIndex + 1)}
              disabled={visiblePageIndex >= pageCount - 1}
              aria-label={tMessages('nextPage')}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
