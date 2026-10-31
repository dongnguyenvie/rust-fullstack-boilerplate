package biz

import "api/common/paging"

// offsetCursor is the cursor of the queues that sort on several columns (MOD-13): the row offset.
type offsetCursor struct {
	O int `json:"o"`
}

// offsetOf reads the offset of a page input.
func offsetOf(in paging.Input) (int, error) {
	if in.After == "" {
		return 0, nil
	}
	var c offsetCursor
	if err := paging.Decode(in.After, &c); err != nil {
		return 0, err
	}
	return max(c.O, 0), nil
}

// offsetPage makes a page from rows fetched with limit size+1 at offset.
func offsetPage[T any](rows []T, in paging.Input, offset int) (paging.Page[T], error) {
	size := in.Size()
	hasNext := len(rows) > size
	if hasNext {
		rows = rows[:size]
	}
	if rows == nil {
		rows = []T{}
	}
	page := paging.Page[T]{Data: rows, PageInfo: paging.PageInfo{HasNextPage: hasNext, HasPreviousPage: offset > 0}}
	if len(rows) > 0 {
		start, err := paging.Encode(offsetCursor{O: offset})
		if err != nil {
			return page, err
		}
		page.PageInfo.StartCursor = &start
	}
	if hasNext {
		end, err := paging.Encode(offsetCursor{O: offset + size})
		if err != nil {
			return page, err
		}
		page.PageInfo.EndCursor = &end
	}
	return page, nil
}
