package model

// Icebreaker catalog mirrored from packages/core/src/constants/icebreaker.constant.ts (CHA-50..55);
// keep it in sync. Placeholders: {name}, {interest}, {jobTitle}, {school}.

// Text is one template in each locale.
type Text struct{ EN, VI string }

// Get returns the template for locale ("en" or "vi").
func (t Text) Get(locale string) string {
	if locale == "vi" {
		return t.VI
	}
	return t.EN
}

// IcebreakerInterest is the opener of one interest; Label fills {interest} mid-sentence.
type IcebreakerInterest struct{ Label, Question Text }

// IcebreakerTemplate is a keyed opener.
type IcebreakerTemplate struct {
	Key  string
	Text Text
}

// IcebreakerSharedPrefix goes before an interest question both members share (CHA-52).
var IcebreakerSharedPrefix = Text{EN: "We both like {interest}!", VI: "Hai mình đều thích {interest}!"}

// IcebreakerInterests is the per-interest opener, keyed by interest (CHA-52).
var IcebreakerInterests = map[string]IcebreakerInterest{
	"travel":       {Label: Text{EN: "travel", VI: "du lịch"}, Question: Text{EN: "What's the best trip you've ever taken?", VI: "Chuyến đi đáng nhớ nhất của bạn là ở đâu?"}},
	"hiking":       {Label: Text{EN: "hiking", VI: "leo núi"}, Question: Text{EN: "Which trail should be on my list?", VI: "Cung đường leo núi nào mình nên thử?"}},
	"camping":      {Label: Text{EN: "camping", VI: "cắm trại"}, Question: Text{EN: "Tent under the stars or glamping?", VI: "Cắm lều ngắm sao hay glamping tiện nghi?"}},
	"beach":        {Label: Text{EN: "the beach", VI: "biển"}, Question: Text{EN: "What's your favourite beach so far?", VI: "Bãi biển yêu thích nhất của bạn là ở đâu?"}},
	"gym":          {Label: Text{EN: "the gym", VI: "tập gym"}, Question: Text{EN: "Leg day: love it or skip it?", VI: "Ngày tập chân: thích hay né?"}},
	"running":      {Label: Text{EN: "running", VI: "chạy bộ"}, Question: Text{EN: "Morning runs or evening runs?", VI: "Bạn chạy bộ buổi sáng hay buổi tối?"}},
	"yoga":         {Label: Text{EN: "yoga", VI: "yoga"}, Question: Text{EN: "Which pose do you still can't do?", VI: "Tư thế yoga nào bạn vẫn chưa làm được?"}},
	"football":     {Label: Text{EN: "football", VI: "bóng đá"}, Question: Text{EN: "Which team do you support?", VI: "Bạn là fan đội bóng nào?"}},
	"badminton":    {Label: Text{EN: "badminton", VI: "cầu lông"}, Question: Text{EN: "Up for a match sometime?", VI: "Hôm nào làm một trận cầu lông không?"}},
	"swimming":     {Label: Text{EN: "swimming", VI: "bơi lội"}, Question: Text{EN: "Pool or open water?", VI: "Bạn thích bơi hồ hay bơi biển?"}},
	"cycling":      {Label: Text{EN: "cycling", VI: "đạp xe"}, Question: Text{EN: "What's the longest ride you've done?", VI: "Chuyến đạp xe dài nhất của bạn là bao xa?"}},
	"cooking":      {Label: Text{EN: "cooking", VI: "nấu ăn"}, Question: Text{EN: "What's your signature dish?", VI: "Món tủ của bạn là món gì?"}},
	"coffee":       {Label: Text{EN: "coffee", VI: "cà phê"}, Question: Text{EN: "What's your go-to coffee order?", VI: "Bạn hay gọi món cà phê nào nhất?"}},
	"food":         {Label: Text{EN: "good food", VI: "ăn uống"}, Question: Text{EN: "What's one place I have to eat at?", VI: "Quán nào mình nhất định phải thử?"}},
	"wine":         {Label: Text{EN: "wine", VI: "rượu vang"}, Question: Text{EN: "Red, white or rosé?", VI: "Vang đỏ, vang trắng hay rosé?"}},
	"music":        {Label: Text{EN: "music", VI: "âm nhạc"}, Question: Text{EN: "What song is stuck in your head right now?", VI: "Bài hát nào đang lởn vởn trong đầu bạn lúc này?"}},
	"concerts":     {Label: Text{EN: "concerts", VI: "đi concert"}, Question: Text{EN: "What's the best show you've been to?", VI: "Concert đáng nhớ nhất bạn từng đi là gì?"}},
	"karaoke":      {Label: Text{EN: "karaoke", VI: "karaoke"}, Question: Text{EN: "What's your karaoke song?", VI: "Bài karaoke tủ của bạn là bài gì?"}},
	"movies":       {Label: Text{EN: "movies", VI: "xem phim"}, Question: Text{EN: "What movie could you watch again and again?", VI: "Bộ phim nào bạn xem bao nhiêu lần cũng không chán?"}},
	"anime":        {Label: Text{EN: "anime", VI: "anime"}, Question: Text{EN: "Which anime should I start with?", VI: "Mình nên bắt đầu xem anime nào?"}},
	"reading":      {Label: Text{EN: "reading", VI: "đọc sách"}, Question: Text{EN: "What's the last book you couldn't put down?", VI: "Cuốn sách gần nhất khiến bạn đọc không rời tay là gì?"}},
	"writing":      {Label: Text{EN: "writing", VI: "viết lách"}, Question: Text{EN: "What do you like to write about?", VI: "Bạn thích viết về điều gì?"}},
	"photography":  {Label: Text{EN: "photography", VI: "chụp ảnh"}, Question: Text{EN: "What's your favourite thing to photograph?", VI: "Bạn thích chụp gì nhất?"}},
	"art":          {Label: Text{EN: "art", VI: "nghệ thuật"}, Question: Text{EN: "Which artist do you keep coming back to?", VI: "Nghệ sĩ nào bạn mê nhất?"}},
	"fashion":      {Label: Text{EN: "fashion", VI: "thời trang"}, Question: Text{EN: "How would you describe your style?", VI: "Phong cách ăn mặc của bạn thế nào?"}},
	"gaming":       {Label: Text{EN: "gaming", VI: "chơi game"}, Question: Text{EN: "What are you playing at the moment?", VI: "Dạo này bạn đang chơi game gì?"}},
	"tech":         {Label: Text{EN: "tech", VI: "công nghệ"}, Question: Text{EN: "What's the coolest gadget you own?", VI: "Món đồ công nghệ xịn nhất bạn có là gì?"}},
	"pets":         {Label: Text{EN: "pets", VI: "thú cưng"}, Question: Text{EN: "Dog person or cat person?", VI: "Bạn mê chó hay mê mèo?"}},
	"volunteering": {Label: Text{EN: "volunteering", VI: "tình nguyện"}, Question: Text{EN: "What cause is close to your heart?", VI: "Hoạt động tình nguyện nào bạn tâm đắc nhất?"}},
	"startups":     {Label: Text{EN: "startups", VI: "khởi nghiệp"}, Question: Text{EN: "What's an idea you'd love to build?", VI: "Bạn ấp ủ ý tưởng khởi nghiệp nào?"}},
}

// IcebreakerDetails are openers about the other member's profile details.
var IcebreakerDetails = []IcebreakerTemplate{
	{Key: "detail.job", Text: Text{EN: "What do you enjoy most about being a {jobTitle}?", VI: "Bạn thích điều gì nhất khi làm {jobTitle}?"}},
	{Key: "detail.school", Text: Text{EN: "What was the best part of {school}?", VI: "Hồi ở {school} bạn nhớ nhất điều gì?"}},
}

// IcebreakerGeneric are the fallback openers.
var IcebreakerGeneric = []IcebreakerTemplate{
	{Key: "generic.week", Text: Text{EN: "Hi {name}! What's the best thing that happened to you this week?", VI: "Chào {name}! Tuần này có chuyện gì vui nhất với bạn?"}},
	{Key: "generic.weekend", Text: Text{EN: "Hey {name}, what does your perfect weekend look like?", VI: "Hi {name}, cuối tuần lý tưởng của bạn trông như thế nào?"}},
	{Key: "generic.twoTruths", Text: Text{EN: "Two truths and a lie, {name}: you go first!", VI: "Chơi \"hai thật một xạo\" nhé {name}, bạn bắt đầu trước!"}},
	{Key: "generic.food", Text: Text{EN: "Hi {name}! Street food or fancy dinner?", VI: "Chào {name}! Bạn thích ăn vỉa hè hay nhà hàng sang chảnh?"}},
	{Key: "generic.trip", Text: Text{EN: "If you could fly anywhere tomorrow, {name}, where would you go?", VI: "Nếu mai được bay đi bất cứ đâu, {name} sẽ đi đâu?"}},
	{Key: "generic.emoji", Text: Text{EN: "Hey {name}! Describe yourself in three emojis.", VI: "Hi {name}! Tả bản thân bằng ba emoji đi."}},
}
