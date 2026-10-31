package biz

import (
	"bytes"
	"fmt"
	"math/bits"
	"strconv"

	"github.com/disintegration/imaging"
)

// dHash is the 64-bit difference hash of an image (MOD-9): 8 rows of 8 comparisons of neighbouring
// pixels of the 9x8 grayscale thumbnail, as 16 hex digits.
func dHash(data []byte) (string, error) {
	img, err := imaging.Decode(bytes.NewReader(data), imaging.AutoOrientation(true))
	if err != nil {
		return "", err
	}
	gray := imaging.Grayscale(imaging.Resize(img, 9, 8, imaging.Box))
	var h uint64
	for y := 0; y < 8; y++ {
		for x := 0; x < 8; x++ {
			h <<= 1
			if gray.NRGBAAt(x, y).R > gray.NRGBAAt(x+1, y).R {
				h |= 1
			}
		}
	}
	return fmt.Sprintf("%016x", h), nil
}

// hamming is the number of differing bits of two dHashes; 64 when either is malformed.
func hamming(a, b string) int {
	x, err1 := strconv.ParseUint(a, 16, 64)
	y, err2 := strconv.ParseUint(b, 16, 64)
	if err1 != nil || err2 != nil {
		return 64
	}
	return bits.OnesCount64(x ^ y)
}
