# Biên bản phỏng vấn nghiệp vụ

> Mỗi buổi phỏng vấn là một mục riêng. Chép **nguyên lời** câu trả lời quan
> trọng trước, rồi mới diễn giải — để không mất sắc thái của người trong cuộc.

## Cách ghi

- Ghi ngày, người tham gia, thời lượng.
- Tách rõ: **câu hỏi** / **câu trả lời nguyên văn** / **diễn giải của người ghi**.
- Đánh dấu `❗` cho câu trả lời mâu thuẫn với tài liệu đã có.
- Đánh dấu `❓` cho câu hỏi chưa được trả lời → chuyển sang
  [danh-sach-no.md](danh-sach-no.md).

---

## Buổi #01 — 2026-12-12

| | |
|---|---|
| **Người tham gia** | Chủ dự án (Founder) — người trực tiếp vận hành hằng ngày |
| **Người phỏng vấn** | Chuyên viên phân tích nghiệp vụ (BA) |
| **Thời lượng** | ~25 phút (phỏng vấn ngược, 9 câu, hỏi từng câu một) |
| **Hình thức** | online / ghi chú gửi lại |

### Bối cảnh buổi nói chuyện

Chủ dự án muốn xây một hệ thống quản trị cho **sữa chua nếp cẩm** dùng cho chính
mình: quản lý khách hàng & đơn hàng, thu chi nguyên vật liệu, biết lợi nhuận,
nhắc nhân viên gọi khách mua lại, quản lý nhiều chi nhánh, quản lý ship với các
bên vận chuyển, biết tủ lạnh mỗi chi nhánh còn bao nhiêu, quản lý sản phẩm bán
theo hộp/combo 5–10–20 (về lâu dài bán thêm sản phẩm khác), và có khách đặt
**gói tháng** (mỗi tuần mua 1 lần). Vì làm việc này hằng ngày nên rất dễ bỏ sót
thói quen vô thức và trường hợp ngoại lệ → buổi phỏng vấn này nhằm moi ra
**quy trình thật**, không bàn về giao diện/công nghệ.

**Phạm vi:** quy trình vận hành thực tế hằng ngày tại 2 chi nhánh (Sài Gòn, Bảo Lộc).

### Câu hỏi & câu trả lời (nguyên văn)

#### Câu 1

> **H:** Hãy nhớ lại **ngày làm việc gần nhất của bạn** — từ lúc sáng bắt đầu công
> việc cho đến khi xử lý xong đơn hàng đầu tiên: Đầu ngày bạn mở cái gì ra xem
> trước tiên (Zalo, Facebook, sổ giấy, file Excel, hay gọi hỏi nhân viên ở chi
> nhánh)? Và khi có một khách nhắn/gọi đặt sữa chua nếp cẩm, thông tin đơn hàng đó
> đi qua những tay ai, được ghi chép ở đâu cho tới lúc hàng rời khỏi tủ lạnh?

> **Đ:**
> - đầu ngày tôi mở zalo nhóm, telegram nhóm lên xem trước có đơn hàng nào nhắn vào đó hay không
> - khi có một khách nhắn/gọi đặt sữa chua nếp cẩm, thông tin đơn hàng đó được đăng vào nhóm zalo, telegram để cho mọi người trong team founder biết và được lưu trên zalo,telegram đó luôn

> **Ghi chú:** Nguồn sự thật duy nhất của đơn hàng hiện là **tin nhắn trong nhóm
> Zalo + Telegram**, không có sổ/Excel trung tâm. Hai kênh song song → cùng một
> đơn có thể tồn tại ở hai nơi với nội dung khác nhau.

#### Câu 2

> **H:** Khi một đơn hàng vừa được thả vào nhóm Zalo hoặc Telegram như vậy, điều gì
> xảy ra tiếp theo để đơn đó **không bị trôi hoặc bị hai người làm trùng**? Cụ
> thể: ai là người chốt xem **chi nhánh nào** sẽ xuất hàng, bằng cách nào người đó
> biết chắc tủ lạnh ở chi nhánh kia còn đủ số hộp (nhất là khi khách đặt combo
> 10–20 hộp), và nếu chi nhánh gần khách nhất hết hàng trong tủ thì lúc đó mọi
> người xoay xở ra sao?

> **Đ:**
> - sẽ có 2 bạn chuyên bên nấu sữa chua nếp cẩm xem và chuẩn bị, hiện tại có 2 chi nhánh 1 ở bảo lộc và 1 ở sài gòn. Ở SG thì có 2 bạn đảm nhiệm nấu và xem đơn, còn bảo lộc thì có 1 bạn đảm nhiệm nấu và xem đơn

> **Ghi chú:** Mỗi chi nhánh là một **đơn vị tự vận hành trọn vòng** (nấu + xem
> đơn), không có điều phối chéo giữa hai chi nhánh. Vai trò "vừa nấu vừa xem
> đơn" rất dễ xung đột khi cao điểm. Vấn đề *chống trôi đơn / chống làm trùng /
> xoay hàng giữa chi nhánh* chưa được trả lời trực tiếp → xem `❓` bên dưới.

#### Câu 3

> **H:** Nói kỹ hơn về **cái tủ lạnh ở mỗi chi nhánh** nhé: Mỗi lần các bạn nấu
> xong một mẻ sữa chua nếp cẩm và cất vào tủ lạnh, bạn có biết chính xác mẻ đó ra
> được bao nhiêu hộp và **tủ đang có hàng của ngày nào (sắp hết hạn chưa)**
> không? Ngoài chuyện bán ra theo đơn (lẻ hay gom thành combo 5, 10, 20 hộp), thực
> tế có những trường hợp nào làm hộp sữa chua biến mất khỏi tủ lạnh mà **không
> thu được tiền** (ví dụ: hết hạn phải bỏ, bị tách nước/lên men chua quá, vỡ khi
> vận chuyển, tặng khách dùng thử, hay người nhà/founder lấy ăn) — và hiện tại các
> bạn đang xử lý, báo lại những hộp đó như thế nào?

> **Đ:**
> - Mỗi lần nấu xong một mẻ sữa chua nếp cẩm và cất vào tủ lạnh, mẻ đó ra được từ 63-64 hộp, và tủ cũng cs hàng của 2-3 ngày nấu trước đó
> - trường hợp nào làm hộp sữa chua biến mất khỏi tủ lạnh mà không thu được tiền bao gồm: hết hạn quá 9 ngày phải bỏ, tặng khách dùng thử, người nhà/founder lấy ăn, hiện tại thì chưa có báo lại những hộp đó

> **Ghi chú:** ❗ Tồn kho thực tế là **nhiều lô chồng lên nhau trong cùng tủ**
> (2–3 ngày nấu gối đầu) với **hạn dùng 9 ngày** → bắt buộc xuất theo lô cũ trước
> (FIFO), nếu không sẽ vừa bán lô mới vừa bỏ lô cũ. Ba loại "hộp rời tủ không thu
> tiền" (hết hạn, tặng thử, người nhà lấy) hiện **không được ghi nhận** → tồn kho
> sổ sách và tủ thật chắc chắn lệch dần.

#### Câu 4

> **H:** Bây giờ nói về nhóm khách rất đặc thù mà bạn nhắc lúc đầu: **khách đặt
> theo gói tháng (mỗi tuần mua 1 lần)** và cách bạn bán **combo 5, 10, 20 hộp**.
> Thực tế khi một khách đăng ký gói tháng, họ **trả tiền trước cả tháng một cục**
> hay **nhận tuần nào trả tuần đó**? Mỗi tuần tới hẹn giao thì ai nhớ mà nhắc
> chuẩn bị hàng? Và khi khách đột xuất báo *"tuần này chị đi công tác, dời sang
> tuần sau"* hoặc *"tuần này cho chị thêm 2 hộp nữa"* thì hiện tại bạn đang ghi
> nhớ và tính tiền bù trừ như thế nào?

> **Đ:**
> - Khi một khách đăng ký gói tháng, họ trả tiền trước cả tháng một cục
> - Mỗi tuần tới hẹn giao phải note bằng giấy lại chứ không ai nhắc cả
> - khi khách đột xuất báo "tuần này chị đi công tác, dời sang tuần sau" hoặc "tuần này cho chị thêm 2 hộp nữa" thì hiện tại đang ghi nhớ bằng note ra giấy thôi và chưa biết cách tính tiền bù trừ thế nào

> **Ghi chú:** ❗ Ba rủi ro chồng lên nhau: (1) **doanh thu nhận trước** cả tháng
> nhưng giao rải từng tuần → doanh thu và chi phí nằm ở hai kỳ khác nhau; (2) lịch
> giao chỉ nằm trên **giấy note**, không ai nhắc → dễ giao sót; (3) **dời tuần /
> thêm hộp chưa có quy tắc bù trừ** → cuối tháng không biết còn nợ khách mấy hộp
> hay khách còn nợ tiền.

#### Câu 5

> **H:** Sang khâu **giao hàng và thu tiền** ở cả Sài Gòn lẫn Bảo Lộc: Khi hàng đã
> lấy ra khỏi tủ lạnh để đi giao, các bạn đang dùng những bên vận chuyển nào (Grab,
> Ahamove, Lalamove, nhân viên tự chạy, hay khách ghé lấy)? Phí ship thực tế ai trả
> — có trường hợp nào bạn thu khách một mức ship cố định (hoặc freeship cho
> combo/gói tháng) rồi **shop tự bù phần chênh** khi trời mưa, giờ cao điểm không?
> Và nếu gặp ca **khách không nghe máy, bom hàng hoặc shipper làm vỡ/chậm** thì
> hàng và tiền ship lúc đó xử lý ra sao?

> **Đ:**
> - Khi hàng đã lấy ra khỏi tủ lạnh để đi giao, hiện tại đang khởi nghiệp ban đầu nên sẽ do 2 bạn ở SG chạy xe đi ship, hoặc tự ghé lấy với đơn đầu tiên thì freeship. Nhưng trong vài tháng tới sẽ dùng những bên vận chuyển khác
> - có trường hợp nào bạn thu khách một mức ship cố định (hoặc freeship cho combo/gói tháng) rồi shop tự bù phần chênh khi trời mưa, giờ cao điểm không? chưa vì hiện tại đơn đầu là freeship
> - nếu gặp ca khách không nghe máy, bom hàng hoặc shipper làm vỡ/chậm thì hàng và tiền ship lúc đó xử lý ra sao: vẫn chưa gặp tình huống này, viện hiện tại đang bán cho những khách thân quen

> **Ghi chú:** Giai đoạn hiện tại: **ship nội bộ bằng xe của nhân viên**, khách
> quen tự ghé lấy, **freeship cho đơn đầu tiên**. Ba ngoại lệ chưa xảy ra (không
> nghe máy, bom hàng, shipper làm vỡ/chậm) nhưng **sẽ xảy ra ngay khi mở rộng
> sang bên vận chuyển ngoài** → cần chốt trước chứ không thể chờ gặp rồi xử lý.

#### Câu 6

> **H:** Bây giờ đi sâu vào bài toán **nguyên vật liệu và lợi nhuận** — đây thường
> là chỗ dễ bị "lãi ảo" nhất: Thực tế khi đi mua nguyên vật liệu (sữa, nếp cẩm,
> đường, hộp nhựa, muỗng, tem nhãn, túi giữ nhiệt...), **ai là người mua**, mua gộp
> cho cả tuần/tháng hay mua lắt nhắt theo từng mẻ nấu? Hai chi nhánh **Sài Gòn và
> Bảo Lộc tự mua riêng** hay có chuyển hàng/nguyên liệu qua lại cho nhau không? Và
> hiện tại hóa đơn mua nguyên liệu cùng các chi phí khác (như tiền xăng tự đi ship,
> tiền điện tủ lạnh, lương các bạn nhân viên) đang được ghi lại ở đâu?

> **Đ:**
> - Thực tế khi đi mua nguyên vật liệu (sữa, nếp cẩm, đường, hộp nhựa, muỗng, tem nhãn, túi giữ nhiệt...), ai là người mua: do 2 bạn ở SG đi mua ở bách hóa xanh, còn ở Bảo Lộc thì do 1 bạn đi mua ở bách hóa xanh
> - Cả 2 chi nhánh đều mua lắt nhắt theo từng mẻ nấu
> - Hai chi nhánh Sài Gòn và Bảo Lộc tự mua riêng
> - hiện tại hóa đơn mua nguyên liệu thì do các bạn đi mua rồi ghi lại trong giấy note còn các chi phí khác như tiền xăng tự đi ship, tiền điện tủ lạnh thì chưa tính tới

> **Ghi chú:** ❗ **Giá vốn mỗi mẻ bị phân tán** thành nhiều lần mua lắt nhắt ở
> Bách Hóa Xanh, ghi giấy note, không gắn chi nhánh/mẻ. Chi phí vận hành thật
> (xăng ship, điện tủ lạnh) **chưa được tính vào bất kỳ đâu** → mọi con số lãi
> tính ra hiện tại đều là **lãi gộp, chưa phải lãi thật**.

#### Câu 7

> **H:** Liên quan trực tiếp tới chỗ mua nguyên liệu và bán hàng đó là **dòng tiền
> thực tế**: Khi khách trả tiền mua sữa chua (chuyển khoản hay tiền mặt), tiền đó
> chảy về đâu — một tài khoản chung, tài khoản riêng của từng founder, hay các bạn
> nhân viên cầm tiền mặt? Ngược lại, lúc các bạn ra Bách Hóa Xanh mua nguyên liệu
> cho mẻ mới thì các bạn **ứng tiền túi rồi cuối tuần quyết toán lại**, hay **rút
> thẳng từ tiền bán hàng / quỹ riêng của chi nhánh**? Và cuối tuần hoặc cuối tháng,
> bạn đang gom số liệu bằng cách nào để biết tháng đó lời hay lỗ?

> **Đ:**
> - Khi khách trả tiền mua sữa chua thì có chuyển khoản và có tiền mặt, tiền đó do 2 bạn ở SG nhận còn ở Bảo Lộc thì do 1 đi mua hàng lúc nãy nhận luôn
> - lúc các bạn ra Bách Hóa Xanh mua nguyên liệu cho mẻ mới thì các bạn rút thẳng từ tiền bán hàng / quỹ riêng của chi nhánh
> - cuối tuần hoặc cuối tháng, vẫn chưa gom số liệu để biết tháng đó lời hay lỗ

> **Ghi chú:** ❗ Đây là **điểm mù lớn nhất**: mỗi chi nhánh tự thu tiền (tiền mặt
> + chuyển khoản vào tài khoản riêng), tự rút ra mua nguyên liệu — **không có quỹ
> chung, không đối soát, chưa từng chốt lãi/lỗ**. Muốn biết lãi thật thì phải dựng
> lại toàn bộ dòng tiền hai chiều (thu – chi) theo từng chi nhánh, từng ngày.

#### Câu 8

> **H:** Bây giờ nói về ý bạn muốn **nhắc nhân viên gọi/nhắn khách mua lại sau vài
> ngày**: Theo thói quen ăn thực tế của khách nhà bạn, **sau bao nhiêu ngày** kể từ
> lúc nhận hàng thì nên hỏi thăm mua lại — mốc đó có khác nhau giữa khách mua **vài
> hộp lẻ** với khách mua **combo 10–20 hộp** không? Hiện tại **ai** là người
> nhắn/gọi cho khách (bạn hay các bạn ở chi nhánh), và khi gọi mà khách bảo *"nhà
> chị chưa ăn hết, mấy hôm nữa gọi lại"* hoặc *"thôi đợt này chị không lấy"* — hay
> với khách **đang chạy gói tháng** — thì bạn muốn tránh những tình huống "vô
> duyên" nào khi nhắc lại?

> **Đ:**
> - Theo thói quen ăn thực tế của khách nhà, với những ai mua 5-10 hộp thì tầm 4-5 ngày là gọi hỏi mua lại còn mua 20 hộp thì tầm 7 ngày
> - Hiện tại bạn của người nào thì người đó sẽ nhắn hoặc gọi
> - khi gọi mà khách bảo "nhà chị chưa ăn hết, mấy hôm nữa gọi lại" hoặc "thôi đợt này chị không lấy" — hay với khách đang chạy gói tháng — thì bạn muốn tránh những tình huống "vô duyên" nào khi nhắc lại: chê sản phẩm ăn dở quá

> **Ghi chú:** Quy tắc nhắc lại **không theo chi nhánh mà theo quan hệ cá nhân**
> ("bạn của ai thì người đó gọi") → mỗi khách phải có **một người phụ trách** để
> tránh hai người cùng gọi. Mốc nhắc: **5–10 hộp → 4–5 ngày; 20 hộp → 7 ngày**.
> Cần loại trừ khỏi danh sách nhắc: khách **đang chạy gói tháng** (đã có lịch giao
> riêng) và khách đã từng **chê sản phẩm** — gọi lại những người này sẽ phản cảm.

#### Câu 9

> **H:** Về **cách tính tiền linh động và kế hoạch bán thêm sản phẩm mới** về lâu
> dài: Hiện tại với khách quen, khi mua **combo 5, 10, 20 hộp** thì bạn giảm giá
> trực tiếp hay tặng thêm hộp — và nếu khách mua số lỡ cỡ (ví dụ **7 hộp** hay
> **12 hộp**) thì bạn tính giá kiểu gì? Có trường hợp khách quen **nhận hàng trước
> rồi vài ngày sau mới chuyển khoản (ghi nợ)** hoặc bạn tự giảm giá riêng cho từng
> người không? Cuối cùng, khi sau này bạn bán thêm sản phẩm khác, những món đó có
> cũng **nấu theo mẻ, trữ tủ lạnh với hạn dùng riêng** và bán **gộp chung trong
> cùng một đơn hoặc gói tháng** không?

> **Đ:**
> - Hiện tại với khách quen, khi mua combo 5, 10, 20 hộp thì tặng thêm hộp
> - Tôi chỉ bán 5,10,20 hộp chứ chưa bao giờ gặp khách 7 hộp hay 12 hộp
> - Có trường hợp khách quen nhận hàng trước rồi vài ngày sau mới chuyển khoản (ghi nợ) hoặc bạn tự giảm giá riêng cho từng người không? hiện tại nhận hàng là trả tiền ngay chứ chưa có ai mắc nợ cả, đôi lúc bạn của founder thì founder sẽ tự giảm 1 ít tiền
> - khi sau này bạn bán thêm sản phẩm khác, những món đó có cũng nấu theo mẻ, trữ tủ lạnh với hạn dùng riêng và bán gộp chung trong cùng một đơn hoặc gói tháng không? có luôn

> **Ghi chú:** ❗ **Combo là tặng hộp chứ không giảm giá** → hàng tặng vẫn là hàng
> thật rời tủ, phải trừ tồn kho và tính vào giá vốn, nếu không lợi nhuận bị thổi
> lên. Đã có **giảm giá tay** của founder cho bạn bè → không khớp bảng giá chuẩn.
> Sản phẩm tương lai **cùng mẻ, cùng tủ lạnh, hạn dùng riêng, gộp chung đơn/gói
> tháng** → mô hình dữ liệu phải hỗ trợ **n-sản phẩm, n-lô, n-hạn** ngay từ đầu,
> không được thiết kế cứng một sản phẩm.

### Phát hiện chính

- Nguồn sự thật của đơn hàng là **nhóm Zalo + Telegram**, không có nơi chốt duy
  nhất.
- **Tồn kho chưa được theo dõi**: mỗi mẻ 63–64 hộp, nhiều lô chồng lên nhau, hạn 9
  ngày, chưa có FIFO, chưa có ghi nhận hộp hỏng/tặng/người nhà lấy.
- **Chưa từng chốt lãi/lỗ**; chi phí vận hành (xăng, điện) chưa được tính; dòng
  tiền mỗi chi nhánh tự thu tự chi, không đối soát.
- **Gói tháng đã thu trước cả tháng**, lịch giao ghi giấy, chưa có quy tắc bù trừ
  khi dời tuần/thêm hộp.
- **Nhắc mua lại theo quan hệ người phụ trách khách**, mốc 4–5 ngày (5–10 hộp) và
  7 ngày (20 hộp); cần loại khách gói tháng và khách đã chê.
- **Combo tặng hộp**, có giảm giá tay; sản phẩm tương lai gộp chung đơn/gói tháng.

### Câu hỏi chưa được trả lời (`❓`)

- ❓ Cơ chế chống **mất đơn / trôi tin nhắn / hai người xử lý trùng** khi đơn chỉ
  nằm trong nhóm chat Zalo + Telegram.
- ❓ Khi **một chi nhánh thiếu hàng** (hoặc khách ở xa chi nhánh kia), có chuyển
  hàng/điều phối giữa Sài Gòn – Bảo Lộc không, và nếu có thì ai quyết.
- ❓ **Lương/thu nhập của các bạn nhân viên** được trả theo cách nào (cố định, theo
  mẻ, theo đơn) và ai trả — vì đây là một khoản chi phí chưa nằm trong tính toán.
- ❓ Quy tắc bù trừ **gói tháng** khi dời tuần / thêm hộp / khách bỏ hẳn.
- ❓ Tiêu chí xác định một khách là **"đã chê sản phẩm"** và thời hạn trước khi
  được phép nhắc lại.

### Việc cần làm sau buổi

- [ ] Chốt danh sách `❓` ở trên trong buổi phỏng vấn #02 (ưu tiên: chống trôi đơn,
      điều phối giữa chi nhánh, quy tắc bù trừ gói tháng).
- [ ] Dùng nội dung file này làm đầu vào cho [use-case.md](use-case.md),
      [nghiep-vu.md](nghiep-vu.md) và `docs/PRD.md`.
- [ ] Chốt lại với Chủ dự án: có cần **quỹ/đối soát chung** giữa các chi nhánh hay
      tiếp tục mỗi chi nhánh tự quản quỹ.

---

## Buổi #02 — 2026-12-12

| | |
|---|---|
| **Người tham gia** | Chủ dự án (Founder) |
| **Người phỏng vấn** | Chuyên viên phân tích nghiệp vụ (BA) |
| **Thời lượng** | ~12 phút (phỏng vấn tiếp nối, 5 câu, chốt các điểm treo `❓` từ Buổi #01) |
| **Hình thức** | online / ghi chú gửi lại |

### Bối cảnh buổi nói chuyện

Buổi #02 nhằm chốt dứt điểm 5 điểm còn treo của Buổi #01: (1) chống trùng đơn khi
nhiều người cùng xem nhóm chat và cách xử lý khi tủ thiếu hàng; (2) cơ cấu team
founder và việc tách lãi lỗ theo chi nhánh; (3) quy tắc combo tặng hộp và gói
tháng; (4) xử lý khách chê, khách hẹn lại, và nhắc gia hạn gói tháng; (5) chi phí
marketing và phân quyền xem số liệu.

### Câu hỏi & câu trả lời (nguyên văn)

#### Câu 1

> **H:** Ở chi nhánh Sài Gòn hiện có **2 bạn cùng xem đơn** trên nhóm Zalo và
> Telegram. Thực tế từ trước đến giờ, khi một đơn mới vừa hiện lên nhóm: Làm sao bạn
> A biết là bạn B **đã nhận đơn đó rồi** để không soạn trùng hai phần? Và nếu có
> khách đột xuất đặt **combo 20 hộp** mà lúc đó trong tủ lạnh chỉ còn **12 hộp**,
> các bạn thường xử lý tình huống đó ra sao (hẹn khách qua hôm sau chờ nấu mẻ mới,
> giao trước 12 hộp rồi giao bù, hay có bao giờ gửi hàng giữa Bảo Lộc và Sài Gòn
> không)?

> **Đ:**
> - Ở chi nhánh Sài Gòn hiện có 2 bạn cùng xem đơn trên nhóm Zalo và Telegram. Thực tế từ trước đến giờ, khi một đơn mới vừa hiện lên nhóm: Làm sao bạn A biết là bạn B đã nhận đơn đó rồi để không soạn trùng hai phần? => hiện tại cả 2 bạn đều ở chung 1 nhà nên sẽ biết sắp xếp để không soạn trùng
> - nếu có khách đột xuất đặt combo 20 hộp mà lúc đó trong tủ lạnh chỉ còn 12 hộp, các bạn thường xử lý tình huống đó ra sao => hẹn khách qua hôm sau chờ nấu mẻ mới và sẽ không bao giờ có trường hợp gửi hàng giữa Bảo Lộc và Sài Gòn

> **Ghi chú:** Việc chống trùng hiện dựa **hoàn toàn vào việc ở chung nhà** → đây là
> cơ chế "người với người", sẽ vỡ ngay khi có người làm xa/mới hoặc hai người cùng
> tin nhắn một lúc. Tồn kho **hai chi nhánh độc lập 100%**, không có chuyển hàng
> chéo Sài Gòn – Bảo Lộc. Khi thiếu hàng: **không giao tách**, hẹn khách hôm sau
> chờ mẻ mới → hệ thống cần chặn/xác nhận theo **số hộp khả dụng trong tủ** trước
> khi nhận đơn.

#### Câu 2

> **H:** Nói rõ hơn về **cơ cấu tiền nong và lợi nhuận** để sau này tính đúng: 3 bạn
> đang nấu và giao hàng (2 bạn ở Sài Gòn, 1 bạn ở Bảo Lộc) là **nhân viên nhận
> lương** (lương cứng tháng, tính theo mẻ, hay theo đơn), hay **chính là người trong
> team founder cùng chia lợi nhuận**? Và khi cuối tháng bạn muốn biết **"lợi nhuận
> như thế nào"**, bạn cần biết **lãi lỗ riêng từng chi nhánh** (Sài Gòn lời bao
> nhiêu, Bảo Lộc lời bao nhiêu) hay chỉ cần **gộp chung toàn bộ** — và tiền dư sau
> khi trừ chi phí ở 2 chi nhánh có được gom về một chỗ hoặc chia lại không?

> **Đ:**
> - 3 bạn đang nấu và giao hàng (2 bạn ở Sài Gòn, 1 bạn ở Bảo Lộc) là nhân viên nhận lương (lương cứng tháng, tính theo mẻ, hay theo đơn), hay chính là người trong team founder cùng chia lợi nhuận? => đó chính là người trong team founder cùng chia lợi nhuận. Trong team founder có 5 người, còn lại 2 bạn thì lo chuyện marketing
> - Và khi cuối tháng bạn muốn biết "lợi nhuận như thế nào", bạn cần biết lãi lỗ riêng từng chi nhánh (Sài Gòn lời bao nhiêu, Bảo Lộc lời bao nhiêu) hay chỉ cần gộp chung toàn bộ — và tiền dư sau khi trừ chi phí ở 2 chi nhánh có được gom về một chỗ hoặc chia lại không? muốn biết riêng Sài Gòn lời bao nhiêu, Bảo Lộc lời bao nhiêu. tiền dư sau khi trừ chi phí ở 2 chi nhánh sẽ riêng

> **Ghi chú:** ❗ Không có lương cứng — cả 5 founder **cùng chia lợi nhuận**, nên mọi
> sai lệch doanh thu/chi phí đều trực tiếp làm sai phần chia của từng người. Lãi lỗ
> và **quỹ tiền dư tách riêng Sài Gòn / Bảo Lộc** → báo cáo bắt buộc phải có **hai
> báo cáo lãi lỗ độc lập**, không chỉ một con số gộp.

#### Câu 3

> **H:** Bây giờ chốt dứt điểm quy tắc cho **combo tặng hộp** và **gói tháng** để
> sau này không bị ghi giấy tay rồi rối bù trừ: (1) Hiện tại khách mua **combo 5, 10,
> 20 hộp** thì cụ thể bạn đang **tặng thêm mấy hộp** cho từng mức (hay số hộp tặng
> có thể thay đổi theo từng đợt)? (2) Với **gói tháng** (trả trước 1 cục, giao mỗi
> tuần 1 lần): một gói chuẩn gồm **mấy tuần**? Và nếu chốt thành quy tắc chuẩn từ
> bây giờ, bạn muốn xử lý 3 ca này như thế nào: khách báo **dời lịch 1 tuần** (đi
> công tác); khách **xin thêm vài hộp** trong tuần giao; khách muốn **dừng gói giữa
> chừng**.

> **Đ:**
> - Hiện tại khách mua combo 5, 10, 20 hộp thì cụ thể bạn đang tặng thêm mấy hộp cho từng mức (hay số hộp tặng có thể thay đổi theo từng đợt)? nếu mua combo 5 thì không tặng, combo 10 tặng 1, combo 20 tặng 3
> - Với gói tháng (trả trước 1 cục, giao mỗi tuần 1 lần): một gói chuẩn gồm mấy tuần? Và nếu chốt thành quy tắc chuẩn từ bây giờ, bạn muốn xử lý 3 ca này như thế nào: một gói chuẩn gồm 4 tuần
>   - Khách báo dời lịch 1 tuần (đi công tác): thì tự động đẩy lùi lịch giao sang tuần kế tiếp
>   - Khách xin thêm vài hộp trong tuần giao: thu tiền lẻ thêm ngay lúc giao
>   - Khách muốn dừng gói giữa chừng: giữ bảo lưu

> **Ghi chú:** Quy tắc chốt: **combo 5 → tặng 0; combo 10 → tặng 1; combo 20 → tặng
> 3**. Gói tháng chuẩn **4 tuần**, trả trước 1 cục. Ba ca ngoại lệ đã có quy tắc
> chuẩn: dời tuần = **đẩy lịch** (không mất buổi); thêm hộp = **thu tiền lẻ ngay**
> (không đụng vào phần đã trả trước); dừng giữa chừng = **bảo lưu** (không hoàn
> tiền, số buổi còn lại giữ nguyên giá trị). Hộp tặng vẫn là hàng thật rời tủ → phải
> trừ tồn kho và tính vào giá vốn.

#### Câu 4

> **H:** Sang nốt phần **chăm sóc & nhắc khách mua lại**: (1) Khi gọi/nhắn hỏi thăm
> mà gặp **khách chê sản phẩm** (ví dụ bảo chua quá, ngọt quá, ăn không hợp), bạn
> muốn **ngừng nhắc mua lại vĩnh viễn** đối với khách đó luôn, hay chỉ **tạm dừng**
> để sau này khi cải tiến công thức mới hỏi lại? (2) Nếu khách không chê mà chỉ bảo
> *"nhà chị vẫn còn, mấy hôm nữa nhắn lại"* thì thường hẹn lùi lại mấy ngày? (3) Với
> **khách gói tháng**, trong 4 tuần đang chạy thì không nhắc mua lẻ — vậy **trước khi
> giao tuần thứ 4 (tuần cuối cùng)**, bạn có cần nhắc người phụ trách nhắn khách
> **gia hạn gói tháng mới** không?

> **Đ:**
> - Khi gọi/nhắn hỏi thăm mà gặp khách chê sản phẩm (ví dụ bảo chua quá, ngọt quá, ăn không hợp), bạn muốn ngừng nhắc mua lại vĩnh viễn đối với khách đó luôn, hay chỉ tạm dừng để sau này khi cải tiến công thức mới hỏi lại? => chỉ tạm dừng để sau này khi cải tiến công thức mới hỏi lại
> - Nếu khách không chê mà chỉ bảo "nhà chị vẫn còn, mấy hôm nữa nhắn lại" thì thường hẹn lùi lại mấy ngày? tầm 2-3 ngày gọi lại tiếp
> - Với khách gói tháng, trong 4 tuần đang chạy thì không nhắc mua lẻ — vậy trước khi giao tuần thứ 4 (tuần cuối cùng), bạn có cần nhắc người phụ trách nhắn khách gia hạn gói tháng mới không? => cần nhắc người phụ trách nhắn khách gia hạn gói tháng mới

> **Ghi chú:** Khách chê → **tạm dừng có lý do** (lưu lý do chê + gắn với lần cải
> tiến công thức để mở lại hàng loạt), không xóa khách. Khách còn hàng → **hẹn lùi
> 2–3 ngày**. Khách gói tháng → **tự nhắc gia hạn trước tuần 4** cho đúng người phụ
> trách.

#### Câu 5

> **H:** Chốt nốt hai điểm về **chi phí chung và phân quyền xem số liệu** trong team
> 5 founder: (1) Với **2 bạn lo marketing** (ví dụ tiền chạy quảng cáo, in tem nhãn,
> làm bao bì, chụp ảnh sản phẩm...), những khoản chi này hiện có phát sinh không —
> và nếu có thì bạn muốn tính thành **chi phí chung riêng của toàn team**, hay **phân
> bổ vào từng chi nhánh** (Sài Gòn / Bảo Lộc)? (2) Trong **team 5 founder**, bạn muốn
> **cả 5 người đều nhìn thấy hết** số liệu doanh thu – chi phí – lợi nhuận của cả hai
> chi nhánh, hay phân tách rõ (ví dụ: chi nhánh nào chỉ thao tác/xem đơn và tủ lạnh
> của chi nhánh đó, còn báo cáo lợi nhuận chỉ một số người xem)?

> **Đ:**
> - Với 2 bạn lo marketing (ví dụ tiền chạy quảng cáo, in tem nhãn, làm bao bì, chụp ảnh sản phẩm...), những khoản chi này hiện có phát sinh không? => có phát sinh
>   - nếu có thì bạn muốn tính thành chi phí chung riêng của toàn team, hay phân bổ vào từng chi nhánh (Sài Gòn / Bảo Lộc)? => phân bổ vào từng chi nhánh
> - Trong team 5 founder, bạn muốn cả 5 người đều nhìn thấy hết số liệu doanh thu – chi phí – lợi nhuận của cả hai chi nhánh, hay phân tách rõ => chi nhánh nào chỉ thao tác/xem đơn và tủ lạnh của chi nhánh đó, còn muốn xem tổng cả 2 hoặc báo cáo lợi nhuận chỉ một số người xem

> **Ghi chú:** Chi phí marketing **có phát sinh thật** và được **phân bổ về từng chi
> nhánh** → mỗi khoản chi marketing phải gắn chi nhánh chịu chi phí ngay khi nhập
> (nếu không, lãi lỗ từng chi nhánh sai). Phân quyền: **mỗi chi nhánh chỉ thao tác
> và xem đơn/tủ lạnh của mình**; xem **tổng cả 2 chi nhánh** và **báo cáo lợi nhuận**
> chỉ dành cho **một số người** (cần chốt danh sách) → mô hình dữ liệu phải có
> **cấp quyền theo chi nhánh + cấp quyền xem báo cáo tài chính**.

### Phát hiện chính & quy tắc đã chốt

- **Tồn kho 2 chi nhánh độc lập 100%**: không bao giờ chuyển hàng chéo Sài Gòn –
  Bảo Lộc. Thiếu hàng → **hẹn khách hôm sau chờ mẻ mới**, không giao tách.
- Việc **chống trùng đơn** hiện chỉ dựa vào "ở chung nhà" → rủi ro khi mở rộng.
- **Team founder 5 người** (2 vận hành Sài Gòn, 1 vận hành Bảo Lộc, 2 marketing),
  **cùng chia lợi nhuận**, không có lương cứng.
- **Lãi lỗ và quỹ tiền dư tách riêng** Sài Gòn / Bảo Lộc → cần 2 báo cáo lãi lỗ độc lập.
- **Chi phí marketing có thật** và **phân bổ về từng chi nhánh**.
- **Combo: 5 → tặng 0; 10 → tặng 1; 20 → tặng 3** (hộp tặng phải trừ tồn kho và
  tính giá vốn).
- **Gói tháng chuẩn 4 tuần**, trả trước 1 cục; dời tuần → **đẩy lịch**; thêm hộp →
  **thu tiền lẻ ngay**; dừng giữa chừng → **bảo lưu**; **trước tuần 4 → nhắc người
  phụ trách xin gia hạn**.
- **Chăm sóc khách**: khách chê → **tạm dừng nhắc** (mở lại khi cải tiến công thức);
  khách còn hàng → **lùi 2–3 ngày**.
- **Phân quyền**: chi nhánh chỉ thao tác/xem đơn & tủ lạnh của mình; **xem tổng và
  báo cáo lợi nhuận chỉ một số người**.

### Trạng thái các câu hỏi treo từ Buổi #01

- ✅ Cơ chế chống **mất đơn / trôi tin nhắn / hai người xử lý trùng** → hiện dựa vào
  việc ở chung nhà; ghi nhận là rủi ro cần cơ chế "nhận đơn" rõ ràng khi làm hệ thống.
- ✅ **Điều phối hàng giữa Sài Gòn – Bảo Lộc** → **không có**, hai kho độc lập hoàn toàn.
- ✅ **Lương/thu nhập nhân viên** → không có lương; 3 bạn vận hành là founder cùng chia
  lợi nhuận.
- ✅ **Quy tắc bù trừ gói tháng** → 4 tuần/gói; dời = đẩy lịch; thêm hộp = thu ngay;
  dừng = bảo lưu.
- ✅ **Tiêu chí "đã chê sản phẩm"** → chưa chốt danh mục lý do, nhưng chốt cơ chế
  **tạm dừng** và mở lại khi cải tiến công thức.

### Chi tiết đã chốt sau buổi #02

Ba điểm còn để mở đã được Chủ dự án trả lời trực tiếp ngay sau buổi #02:

- ✅ **Tỷ lệ phân bổ chi phí marketing** giữa Sài Gòn và Bảo Lộc: **nhập trực tiếp theo chi
  nhánh** (không chia theo tỷ lệ doanh thu, không 50/50) → mỗi khoản chi marketing
  phải chọn chi nhánh chịu chi phí khi nhập liệu.
- ✅ **Ai trong 5 founder được xem báo cáo lợi nhuận tổng**: **ưu tiên 2 bạn founder đảm
  nhiệm marketing** (2 bạn này được xem báo cáo tổng lợi nhuận của cả hai chi nhánh).
- ✅ **Danh mục lý do khách chê**: **chua quá**, **ngọt quá**.

> **Nguyên văn trả lời của Chủ dự án:**
>
> - Tỷ lệ phân bổ chi phí marketing giữa SG và Bảo Lộc: nhập trực tiếp theo chi nhánh
> - Ai trong 5 founder được xem báo cáo lợi nhuận tổng: ưu tiên 2 bạn founder đảm nhiệm marketing
> - Danh mục lý do khách chê: chua quá , ngọt quá

> Còn một điểm mở nhỏ cho buổi sau: có cần thêm lý do chê ngoài `chua quá` và
> `ngọt quá` (ví dụ `ăn không hợp`, `lý do khác`) khi thực tế phát sinh hay không.

### Việc cần làm sau buổi

- [x] Chốt 3 chi tiết còn để mở ở trên với Chủ dự án.
- [ ] Chuyển sang viết [nghiep-vu.md](nghiep-vu.md), [use-case.md](use-case.md) và
      `docs/PRD.md` từ hai biên bản #01 + #02.
- [ ] Kiểm tra lại [pham-vi.md](pham-vi.md) xem phạm vi có cần cập nhật theo phát
      hiện mới (tách lãi lỗ chi nhánh, phân bổ marketing, phân quyền).

---

## Bổ sung số liệu sau hồ sơ nghiệp vụ — 2026-12-12

> Trả lời 5 câu hỏi còn thiếu thông tin (nguyên văn).

> **Đ:**
> - Giá bán & giá vốn: hiện tại do tôi chưa mua nguyên liệu được số lượng sỉ nên giá vốn một hộp là 4500 VND, mỗi hộp giá bán 9000VND, combo 5 hộp giá bán 45000VND, combo 10 hộp giá bán 90000VND, combo 20 hộp giá bán 180000VND. Nếu sau này mua nguyên liệu được số lượng sỉ thì giá vốn sẽ thấp hơn. Một mẻ 63–64 hộp tốn 250000VND
> - Tần suất & hao hụt: Chi nhánh SG nấu 3-4 mẻ/ tuần còn bảo lộc thì chưa khai trương
>   - trung bình mỗi tuần bỏ/tặng/người nhà lấy bao nhiêu hộp: hiện tại lâu lâu mới xuất hiện thôi
> - Trường thông tin của một đơn: khi đăng lên nhóm Zalo/Telegram hiện  tên, SĐT, địa chỉ, giờ giao, ghi chú…
> - Giao hàng ở Bảo Lộc: đi xe máy giao, có freeship đơn đầu
> - Vai trò của chính bạn: tôi thuộc nhóm 2 bạn marketing và vận hành Sài Gòn luôn
>   - ngoài 2 bạn marketing, ai được xem báo cáo lợi nhuận tổng: không còn ai

> **Ghi chú:** ❗ Ba điểm làm thay đổi bức tranh nghiệp vụ: (1) **Bảo Lộc chưa khai
> trương** → hiện chỉ có một chi nhánh thật đang vận hành là Sài Gòn (3–4 mẻ/tuần);
> (2) đã có **giá vốn 4.500đ/hộp và giá bán 9.000đ/hộp** → lần đầu tiên tính được lãi
> gộp (50%) và giá vốn hộp tặng combo; (3) **chỉ 2 bạn marketing** được xem báo cáo lợi
> nhuận tổng, Chủ dự án kiêm cả marketing và vận hành Sài Gòn.

---

## Điều chỉnh mô hình phân quyền theo chức vụ — 2026-12-12

> **Bối cảnh:** Phần ghi chú trên (và câu trả lời Buổi #02 Câu 5) đang chốt quy tắc
> **"xem báo cáo lợi nhuận tổng chỉ dành cho 2 bạn founder marketing — ngoài 2 người
> này không còn ai"**. Chủ dự án sau đó quyết định **bỏ cơ chế phân quyền chéo kiểu
> này** và thay bằng mô hình phân cấp theo chức vụ. Nội dung dưới đây **thay thế** quy
> tắc phân quyền cũ ở Buổi #02 Câu 5 và ở mục "Bổ sung số liệu"; các nội dung khác của
> hai biên bản **giữ nguyên giá trị lịch sử**.

### Nguyên văn trao đổi

> - "thay vì quyền chéo 5 founder thì tôi muốn **cả 5 founder đều có quyền như nhau
>   (chủ shop - admin)**. Thay vào đó **phân cấp theo chức vụ** như sale & CSKH, kế
>   toán..."
> - "bộ 5 chức vụ trên đã sát với dự tính nhân sự của mình"

### Quyết định đã chốt

1. **Cả 5 founder đều có quyền ngang nhau** — cùng một chức vụ **Chủ shop (Admin)**,
   không còn kiểu "chỉ 2 bạn marketing được xem lợi nhuận tổng" và "chi nhánh nào chỉ
   xem chi nhánh đó" áp lên nhóm founder.
2. Quyền hạn được phân cấp theo **chức vụ (Role)** như sale & CSKH, kế toán, vận hành,
   giao hàng — để khi tuyển thêm nhân sự (hoặc mở thêm chi nhánh) chỉ cần gán chức vụ
   thay vì tạo tài khoản founder mới.
3. Phân quyền chạy trên **2 trục độc lập**:

   | Trục | Quyết định điều gì | Giá trị |
   |---|---|---|
   | **Chức vụ (Role)** | Được thao tác những nghiệp vụ nào | 5 chức vụ cốt lõi (bên dưới) |
   | **Phạm vi chi nhánh (Branch Scope)** | Được xem dữ liệu chi nhánh nào | `Toàn hệ thống` hoặc `Chỉ chi nhánh được gán` (Sài Gòn / Bảo Lộc) |

4. **5 chức vụ cốt lõi** (chi tiết nhiệm vụ & ma trận quyền: xem
   [nghiep-vu.md](nghiep-vu.md#1-ai-dùng-danh-sách-vai-trò--công-việc-hằng-ngày)):

   | # | Chức vụ | Phạm vi chi nhánh |
   |---|---|---|
   | 1 | **Chủ shop (Admin)** — cả 5 founder | Toàn hệ thống (xem gộp + tách riêng từng chi nhánh) |
   | 2 | **Sale & CSKH** | Theo chi nhánh được gán (hoặc toàn hệ thống nếu trực Zalo/Page chung) |
   | 3 | **Vận hành chi nhánh (Bếp & Kho)** | Bắt buộc đúng 1 chi nhánh |
   | 4 | **Giao hàng (Shipper nội bộ)** | Chỉ các đơn được phân công tại chi nhánh |
   | 5 | **Kế toán** | Toàn hệ thống (xem tách riêng từng chi nhánh & tổng) |

5. **Hai quy tắc bổ sung:**
   - **Kiêm nhiệm nhiều chức vụ (multi-role):** 1 tài khoản được gán nhiều chức vụ cùng
     lúc — phản ánh thực tế hiện tại (2 bạn Sài Gòn vừa nấu vừa đi ship).
   - **Nhật ký thao tác (Audit Log):** vì cả 5 founder ngang quyền Admin, mọi thao tác
     nhạy cảm (sửa giá vốn, giảm giá cho bạn, hủy đơn đã thu tiền, sửa số liệu quỹ/hao
     hụt) phải tự động ghi *ai làm — khi nào — từ gì sang gì* để đối chiếu khi chia lợi
     nhuận.

### Việc cần làm sau quyết định này

- [x] Cập nhật [nghiep-vu.md](nghiep-vu.md) theo 5 chức vụ & ma trận quyền mới.
- [x] Cập nhật [so-do-use-case.puml](so-do-use-case.puml) (đổi 3 tác nhân founder cũ
      thành 5 tác nhân theo chức vụ) và render lại `so-do-use-case.png`.
- [x] Đồng bộ [use-case.md](use-case.md): cột "Vai trò" ở UC-01 → UC-32; bổ sung use
      case quản lý tài khoản & phân quyền.
- [ ] Bổ sung mục "Phân quyền" vào `docs/pham-vi.md` và mục "Người dùng mục tiêu" của
      `docs/PRD.md`.

---

## Bổ sung nghiệp vụ Thẻ tích điểm — 2026-12-14

> **Bối cảnh:** Ngày 2026-12-14, Chủ dự án thống nhất với team founder bổ sung chức năng
> **Thẻ tích điểm giữ chân khách hàng** khi mua sữa chua nếp cẩm. Mục này **bổ sung mới**
> cho hai biên bản Buổi #01/#02 và phần "Điều chỉnh mô hình phân quyền theo chức vụ" —
> nội dung cũ **giữ nguyên giá trị lịch sử**.

### Nguyên văn trao đổi

> - "tôi mới thống nhất với team founder đó là có chức năng Thẻ tích điểm giữ chân khách khi mua sữa chua nếp cẩm. Khi có khách hàng tới nhân viên bán hàng sẽ xin hỏi số điện thoại của khách hàng để lưu thông tin tích điểm, nếu số điện thoại đó chưa mua bao giờ thì tạo hồ sơ khách hàng mới (kèm tên) để bắt đầu tích điểm, còn nếu số đó đã đăng ký trước đó rồi thì sẽ hiện cho nhân viên lịch sử mua hàng trước đó. Nếu mỗi lần trên 5 hũ trở lên thì sẽ được tích 1 lần, đủ 5 lần thì tặng 1 hủ."
> - "Tôi thay đổi một xíu đó là khi tích đủ 5 lần mua thì sẽ được tặng **2 hũ** thay vì 1 hũ trước đó"
> - "từ 5 hũ trở lên và Tính theo hũ khách trả tiền"
> - "đơn mua nhiều 10,20 hũ vẫn tích 1 lần; Mỗi đơn đạt ngưỡng chỉ tích tối đa 1 lần VÀ có cộng dồn với khuyến mãi Combo 10 tặng 1 / Combo 20 tặng 3"
> - "Cộng khi thu tiền hoàn tất đơn; Nếu hủy đơn hoặc giao thất bại thì hệ thống tự trừ lại 1 lần tích (vẫn trong trường hợp đã thu tiền hết rồi)"
> - "Tặng kèm vào đơn mua hàng"
> - "Thẻ tích điểm dùng chung toàn hệ thống (Sài Gòn + Bảo Lộc sau này)"
> - "Điểm tích không hết hạn; Khi mở thêm sản phẩm mới thì chỉ tính riêng Sữa chua nếp cẩm"
> - "Hũ tặng tích điểm (~4.500đ giá vốn) vẫn trừ tồn FEFO và tính vào giá vốn của chi nhánh xuất hàng giống hũ tặng combo"

### Quyết định đã chốt

1. **Phạm vi: đưa vào BẢN ĐẦU v1.0 (Must)** — tích hợp trực tiếp vào vòng 8 UC Bản đầu
   (`UC-09`, `UC-14`, `UC-16`, `UC-32`) và 9 màn hình hiện có (`SCR-01`..`SCR-09`).
   **Không** phát sinh Use Case thứ 9, **không** thêm màn hình mới, **không** vi phạm
   guardrail #1 của [ADR 001](../adr/001-chon-cong-nghe.md).

2. **Định danh khách & tra cứu tại quầy (`UC-09`, `SCR-06`):** nhân viên hỏi SĐT khách.
   - SĐT **chưa từng mua** → hiện nhãn *khách mới*, bắt nhập tên để tạo hồ sơ `customers`
     mới và bắt đầu tích điểm.
   - SĐT **đã đăng ký** → hiện **lịch sử mua hàng trước đó** (các đơn gần nhất) và
     **tiến độ thẻ tích điểm `x/5 lần`**.

3. **Ngưỡng tích điểm:** một đơn được tính **1 lần tích** khi tổng `paid_quantity`
   (hũ **khách trả tiền**, **không** tính hũ tặng combo) của sản phẩm đủ điều kiện
   **≥ 5 hũ**. Chỉ áp dụng cho **Sữa chua nếp cẩm**; sản phẩm mới thêm về sau **không**
   tự động áp dụng.

4. **Mỗi đơn tối đa 1 lần tích:** đơn 10 hũ, 20 hũ… vẫn chỉ cộng 1 lần, **không** chia bội.
   Thẻ tích điểm **cộng dồn** với khuyến mãi combo (Combo 10 tặng 1, Combo 20 tặng 3).

5. **Thời điểm cộng điểm:** cộng `+1` lần tích khi **thu tiền hoàn tất đơn (`UC-16`)**.
   **Thu hồi `-1` lần tích** khi hủy đơn hoặc giao thất bại **trong trường hợp đã thu tiền**
   (tức đã từng cộng điểm).

6. **Đổi thưởng:** tích đủ **5 lần** → tặng **2 hũ** Sữa chua nếp cẩm, nhận dưới hình thức
   **tặng kèm vào đơn mua hàng** (không tạo đơn 0 đồng). Điểm tích **không hết hạn** và
   **dùng chung toàn hệ thống** (Sài Gòn + Bảo Lộc sau này).

7. **Tồn kho & lãi lỗ:** 2 hũ tặng thẻ tích điểm vẫn là hàng thật rời tủ → **trừ tồn kho
   FEFO (`UC-14`)** và **tính vào giá vốn của chi nhánh xuất hàng (`UC-32`)** giống hũ
   tặng kèm combo (**~4.500 VND/hộp**).

> ❗ Ba điểm làm thay đổi bức tranh nghiệp vụ: (1) bảng `customers` từ chỗ chỉ phục vụ
> kiểm tra `Freeship đơn đầu` nay trở thành **thẻ tích điểm** có số dư; (2) số điểm cộng
> phụ thuộc **thời điểm thu tiền**, không phụ thuộc lúc lên đơn → hủy đơn đã thu tiền phải
> **thu hồi điểm**; (3) tổng hộp thực xuất của một dòng đơn có **3 thành phần** (hộp tính
> tiền + hộp tặng combo + hộp tặng tích điểm), ảnh hưởng trực tiếp `UC-14` và `UC-32`.

### Việc cần làm sau quyết định này

- [ ] Bổ sung mục quy tắc Thẻ tích điểm vào [nghiep-vu.md](nghiep-vu.md).
- [ ] Cập nhật luồng chính / ngoại lệ / tiêu chí chấp nhận của `UC-09`, `UC-14`, `UC-16`,
      `UC-32` trong [use-case.md](use-case.md).
- [ ] Đồng bộ mô tả phạm vi Bản đầu ở [pham-vi.md](pham-vi.md) và `docs/PRD.md`
      (giữ nguyên 8 UC Must / 9 màn hình).
- [ ] Thiết kế dữ liệu: bảng sổ cái tích điểm, cột số dư trên `customers`, cột hũ tặng
      tích điểm trên `order_items`, cờ sản phẩm đủ điều kiện — trong
      [database/so-do.md](../database/so-do.md).
- [ ] Bổ sung endpoint tra cứu khách vào [phan-quyen.md](../phan-quyen.md) và mã lỗi
      `BIZ-012` vào [bang-ma-loi.md](../bang-ma-loi.md).
- [ ] Cập nhật [man-hinh.md](../man-hinh.md) và [wireframe/index.html](../wireframe/index.html)
      cho `SCR-06` / `SCR-07` / `SCR-08`.

---

## Bổ sung nghiệp vụ Bán trực tiếp tại quầy (POS gọn `SCR-10`) — 2026-12-14

### Nguyên văn trao đổi

> "trong trường hợp khách hàng tự đến trực tiếp quầy của tôi mua thì sao? có cần thay đổi gì không?"

> "tỷ lệ khách ghé trực tiếp quầy mua thường xuyên"

> "Với Freeship đơn đầu: khách từng ghé quầy mua rồi, sau đó đặt ship lần đầu thì có hay
> không được Freeship? vẫn được freeship"

> "Chọn Mức 3 (POS gọn SCR-10 ngay ở v1.0)"

> "xác nhận chưa làm in bill nhiệt & quản lý két ca ở v1.0, và cho phép khách vãng lai
> không SĐT (không tích điểm, không ảnh hưởng Freeship)"

### Bối cảnh & vấn đề phát hiện

Luồng cũ chỉ có `Khách tự ghé lấy` (`SELF_PICKUP`) dành cho khách **đặt trước rồi ghé lấy**,
phải đi qua 5–6 bước ở 2 màn hình (`SCR-06` → `SCR-07` → `Nhận soạn` → `Xuất kho FEFO` →
`Sẵn sàng giao` → `Thu tiền tại quầy`). Với khách **bước thẳng vào quầy mua ngay** (10–15 giây
một lượt) thì luồng này quá dài, đồng thời vướng 3 điểm:

1. **Lệch quyền 1 người đứng quầy:** `Sale & CSKH` được tạo đơn nhưng không được xuất kho/thu
   tiền; `Vận hành chi nhánh` được xuất kho/thu tiền nhưng không được tạo đơn.
2. **Khách mua lẻ 1–2 hũ ngại đọc SĐT:** trước đây mọi đơn đều bắt buộc `customer_id` có SĐT
   10 số, dễ sinh SĐT giả và dồn điểm tích sai vào một số giả.
3. **`Freeship đơn đầu` bị mất oan:** khách từng ghé quầy mua 1 lần (vốn không mất ship), hôm
   sau đặt giao tận nơi lần đầu lại bị tính là khách cũ.

### Quyết định đã chốt

| # | Nội dung | Giá trị đã chốt |
|---|---|---|
| 1 | Mức áp dụng | **Mức 3** — thêm màn hình riêng **`SCR-10: Bán tại quầy (POS gọn)`** (`/ban-tai-quay`) **ngay ở Bản đầu v1.0**, không nhồi nút tắt vào `SCR-06` |
| 2 | Phạm vi v1.0 của POS | Chỉ **POS gọn**: chọn món/combo 1 chạm (kèm tồn tủ lạnh) + tra cứu SĐT thông minh **hoặc** gạt *Khách vãng lai* + đổi thẻ `5/5 → 2 hũ` + chọn `Tiền mặt`/`Chuyển khoản` + 1 nút `Thu tiền & Xuất tủ ngay` |
| 3 | **Không làm ở v1.0** | **Không in hóa đơn bill nhiệt**; **không quản lý mở/đóng ca két tiền**; không quét mã vạch, không chiết khấu tay, không tính tiền thối |
| 4 | Khách vãng lai | Được phép **không lưu SĐT** khi bán tại quầy: `orders.customer_id = NULL`, `customer_phone_snapshot = NULL`, `customer_name_snapshot = 'Khách vãng lai'`; **không tích điểm**, **không đổi thưởng**, **không ảnh hưởng Freeship**. Chỉ hợp lệ với `SELF_PICKUP` |
| 5 | `Freeship đơn đầu` | Chỉ xét các đơn `COMPLETED` có **giao tận nơi** (`INTERNAL_BIKE`). Đơn `SELF_PICKUP` (kể cả mua tại quầy) **không** làm mất quyền Freeship đơn giao đầu tiên |
| 6 | Một giao dịch | `Thu tiền & Xuất tủ ngay` chạy trọn gói trong **1 giao dịch DB**: tạo đơn (`UC-09`) + trừ kho FEFO (`UC-14`) + thu tiền & cộng `+1` lần tích nếu có SĐT và ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền (`UC-16`) |
| 7 | Quyền gọi POS | `Chủ shop (Admin)` toàn quyền **hoặc** tài khoản kiêm đồng thời `Sale & CSKH` + `Vận hành chi nhánh` tại đúng chi nhánh; thiếu 1 trong 2 vai trò → `AUTH-002` |

### Ảnh hưởng tới hồ sơ thiết kế

- **Số bảng CSDL vẫn là 16** — không thêm bảng; chỉ nới `orders.customer_id` và
  `orders.customer_phone_snapshot` cho phép `NULL` (kèm 2 ràng buộc chống lạm dụng).
- **Số màn hình 9 → 10** (`SCR-01`..`SCR-10`); **số Use Case Must vẫn là 8**
  (`SCR-10` nằm trong `UC-09` + `UC-14` + `UC-16`, không phát sinh UC mới).
- **Endpoint mới 1 cái:** `POST /api/orders/counter-sale` (31 → 32 endpoint).
- **Không thêm mã lỗi mới** — dùng lại `VAL-001`, `VAL-002`, `VAL-003`, `BIZ-004`, `BIZ-012`,
  `AUTH-002`.

### Việc cần làm sau quyết định này

- [x] Bổ sung mục quy tắc Bán tại quầy vào [nghiep-vu.md](nghiep-vu.md).
- [x] Cập nhật luồng chính / ngoại lệ / tiêu chí chấp nhận của `UC-09`, `UC-14`, `UC-16`.
- [x] Đồng bộ phạm vi ở [pham-vi.md](pham-vi.md) và `docs/PRD.md` (10 màn hình).
- [x] Nới ràng buộc `orders` + thêm 2 `CHECK` trong
      [database/so-do.md](../database/so-do.md).
- [x] Thêm endpoint `POST /api/orders/counter-sale` vào [phan-quyen.md](../phan-quyen.md).
- [x] Đặc tả `SCR-10` trong [man-hinh.md](../man-hinh.md) và
      [wireframe/index.html](../wireframe/index.html).

---

## Bổ sung nghiệp vụ Tra cứu SĐT thông minh (`SCR-06`, `SCR-10`) — 2026-12-14

**Bối cảnh:** Nhân viên phải nhớ hoặc gõ đúng đủ 10 số mới thấy hồ sơ khách → chậm,
dễ tạo trùng hồ sơ khi khách đọc số lộn xộn. Đã chốt **nhóm 1 + 2 + 4** (gõ tắt thông minh).

**Quyết định đã chốt:**

1. **Chuẩn hóa SĐT trước khi so khớp:** bỏ khoảng trắng, dấu chấm, gạch ngang;
   `+84` → `0` (ví dụ `+84 903 111 222` → `0903111222`).
2. **Tìm theo 3 kiểu cùng lúc:** đầu số (khớp từ đầu, ưu tiên hạng 1) · **4 số cuối**
   (khớp giữa chuỗi) · **tên không dấu** (bỏ dấu tiếng Việt bằng `stripAccents`).
3. **Chốt chặn hiệu năng:** chỉ tìm khi gõ **≥ 3 ký tự**; trả tối đa **5 kết quả** mỗi lần.
4. **Kỹ thuật:** bật `pg_trgm` + `idx_customers_phone_trgm`, `idx_customers_full_name_trgm`;
   endpoint đổi từ `lookup?phone=` sang **`lookup?q=`** (nhận cả số lẫn tên).
5. **Giao diện:** ô **SĐT đứng trước** ô Tên khách; dưới ô hiện khối **`GỢI Ý KHÁCH`**
   (tên · SĐT · tiến độ thẻ · nhãn đủ điều kiện tặng). Bấm 1 dòng là điền hết hồ sơ.

**Ảnh hưởng hồ sơ:** đã áp dụng cho `SCR-06` (tạo đơn) và `SCR-10` (bán tại quầy).
Không phát sinh Use Case mới; vẫn thuộc `UC-09` (tìm/tạo hồ sơ khách khi lập đơn).

---

## Cập nhật cơ chế đổi Thẻ tích điểm — 2026-12-14

**Bối cảnh:** Cơ chế cũ để khách treo ở `5/5` rồi chờ tới đơn **thứ 6** mới bấm đổi tay
→ khách phải mua 1 đơn "vô ích" trước khi nhận 2 hũ tặng, và nhân viên dễ quên bật tick.

**Quyết định đã chốt (Chủ dự án):**

1. **Auto đổi ngay ở đơn thứ 5:** khi khách đang có **`4/5`** lần tích và đơn hiện tại có
   **≥ 5 hũ *Sữa chua nếp cẩm* trả tiền** (không tính hũ tặng combo), hệ thống **tự động**
   bật `Đổi 5 lần → Tặng 2 hũ` và cộng **2 hũ tặng thẻ** vào chính đơn đó — không còn tick tay.
2. **Chỉ chốt khi thanh toán hoàn tất:** số dư thẻ **không** đổi lúc lập đơn. Với đơn giao
   (`SCR-06`), thẻ vẫn `4/5` suốt `Chờ soạn` / `Chờ mẻ mới`; chỉ khi `SCR-08` xác nhận
   **thu tiền & hoàn tất** mới ghi sổ `+1` rồi `-5` và **reset về `0/5`**. Với POS (`SCR-10`),
   việc thu tiền nằm trong cùng 1 giao dịch nên reset `0/5` ngay sau khi bấm nút.
3. **Không cộng dồn thành `1/5`:** đơn thứ 5 đã dùng để chạm mốc, nên sau khi hoàn tất thẻ
   về **`0/5`** chứ không phải `1/5`. Số dư hồ sơ khách luôn nằm trong **`0..4`**.
4. **Chống đổi trùng:** mỗi khách chỉ được có **1 đơn đang mở** gắn hộp tặng tích điểm;
   lập đơn thứ hai khi đơn đầu chưa hoàn tất → chặn bằng `BIZ-012`.
5. **Hủy / giao thất bại:** trước khi thu tiền thì thẻ giữ nguyên `4/5`. Nếu đơn **đã** hoàn tất
   rồi mới hủy thì hoàn nguyên: đơn thường `-1` lần; đơn thứ 5 khôi phục về `4/5`.
6. **Áp dụng đồng nhất** cho cả `SCR-06` (tạo đơn giao) và `SCR-10` (bán tại quầy).

**Ảnh hưởng hồ sơ:** không thêm UC, không thêm bảng, không thêm mã lỗi; chỉ đổi điều kiện
`BIZ-012` và siết `customers.loyalty_stamp_count` về dải `0..4`.


---

## Cập nhật thu hẹp phạm vi Kế toán theo chi nhánh — 2026-12-23

**Bối cảnh:** Yêu cầu bổ sung/thay đổi từ Chủ dự án: thu hẹp phân hệ tài chính (**Báo cáo lãi lỗ `UC-32`**, **Sổ quỹ `UC-31`**, **Chi phí vận hành `UC-29`**, **Chi phí Marketing `UC-30`** và các quyền/màn hình đối soát liên quan) phân quyền theo từng chi nhánh được gán; **chỉ duy nhất Chủ shop (`ADMIN`)** được xem số liệu tổng thể nhiều chi nhánh và khối `Tổng hợp` toàn hệ thống.

**Quyết định đã chốt (Chủ dự án — 2026-12-23, đợt `v1.6`, Mức 3):**

1. **`1B` — Phạm vi `Kế toán (ACCOUNTANT)` trên `SCR-18`:** Bắt buộc **đúng 1 chi nhánh duy nhất** (`scope_type = 'BRANCH'`; `is_global_scope_required = false`, `is_single_branch_required = true`), giống `Vận hành chi nhánh`. Không được gán `GLOBAL` hay nhiều chi nhánh.
2. **`2A` — Khối `Tổng hợp` trên `SCR-09` (`UC-32`) và tệp xuất CSV/PDF:** Chặn hoàn toàn khối `Tổng hợp` (`total: null`) với `Kế toán` (kể cả khi có nhiều chi nhánh); chỉ trả đúng 1 chi nhánh được gán ở cả JSON lẫn CSV/PDF; cảnh báo `E4` chỉ tính trên chi nhánh đó. Chỉ `Chủ shop (Admin)` thấy đủ chi nhánh và `Tổng hợp`.
3. **`3A` — Chi phí Marketing phân bổ đa chi nhánh (`UC-30`, `SCR-14`):** `Kế toán` chỉ xem và ghi nhận khoản chi phân bổ 100% vào chi nhánh mình. Khoản chi phân bổ đa chi nhánh hoặc chứa chi nhánh ngoài phạm vi giao riêng `Chủ shop (Admin)` nhập. Khi `Kế toán` xem danh sách, chỉ trả và cộng tổng theo phần phân bổ thuộc chi nhánh mình — **tuyệt đối không lộ `total_amount_vnd` gốc của khoản chi đa chi nhánh**.
4. **`4A` — 6 màn hình đối soát & `/api/branches`:** Thu hẹp đồng bộ 100% theo đúng 1 chi nhánh được gán trên `SCR-03`, `SCR-04`, `SCR-05`, `SCR-07`, `SCR-08`, `SCR-11` và `GET /api/branches`. Cố truy cập ngoài phạm vi → `403 AUTH-002` + `audit_logs.AUTH_DENIED`.
5. **`5A` — Danh mục Sản phẩm & Combo (`UC-02`, `SCR-02`):** Giữ `Kế toán` chỉ xem `GET /api/products` và `GET /api/products/options` (kèm giá vốn tham chiếu).
6. **`6A` — Chuyển đổi dữ liệu `user_branch_roles` cũ (`GLOBAL`) trong Migration `009`:** Tự động chuyển mọi dòng `ACCOUNTANT / GLOBAL` đang hoạt động sang `BRANCH / SG`; cập nhật `seed/001_auth_seed.js` sang `BRANCH / SG`.
7. **Câu 7 — Lọc chi nhánh `SCR-12` & `SCR-13`:** Tự động khóa cứng đúng 1 chi nhánh theo `1B` (không có tùy chọn "Tất cả chi nhánh").

**Ảnh hưởng hồ sơ:** không thêm Use Case mới; cập nhật nối tiếp 10 tệp `docs/`, tạo Migration `009_v1_6_accountant_branch_scope.{up,down}.sql` tương thích ngược, giữ nguyên `ADR 001`, `ADR 002` và `kien-truc.md`.


---

## Bổ sung nghiệp vụ Kho nguyên liệu & Định mức công thức (v1.7 — 2026-12-24)

**Bối cảnh:** Chủ dự án duyệt bổ sung phân hệ **Kho nguyên liệu** theo chi nhánh và **Định mức công thức** cho mẻ nấu để tự động trừ tồn kho nguyên liệu và tính giá vốn mẻ nấu tại `UC-04` (`SCR-03`). Phân loại **Mức 3 (Thêm phân hệ / Thay đổi lớn xuyên phân hệ)**; giữ nguyên `ADR 001`, `ADR 002`.

**8 quyết định đã chốt (Chủ dự án — 2026-12-24):**

1. **`1B` — Đơn giá xuất nguyên liệu:** Xuất theo **đúng lô nhập (FIFO từng phiếu nhập)**. Mỗi phiếu nhập lưu số lượng còn lại và đơn giá nhập; xuất lô cũ nhất trước (`received_date ASC, created_at ASC, id ASC`), hết lô mới sang lô kế tiếp.
2. **`2A` — Gia vị nhỏ khó cân đong (đường, muối):** Vẫn quản lý tồn kho theo đơn vị nhập (kg/bao/lọ), trừ theo định mức mỗi mẻ; cho phép **kiểm kê điều chỉnh** có lý do để khớp tồn thực tế.
3. **`3A` — Ghi sổ quỹ `UC-31` khi nhập kho:** Ghi giảm quỹ **1 lần lúc nhập kho** nếu nguồn tiền là `BRANCH_FUND` (`source_type = INGREDIENT_RECEIPT`); khi lưu mẻ nấu từ kho (`funding_source = INGREDIENT_STOCK`) **không ghi lại** dòng chi quỹ, chỉ tính giá vốn mẻ cho `UC-32` — tách bạch dòng tiền (ngày chi tiền mua) với giá vốn (kỳ tiêu hao).
4. **`4A` — Phân quyền:** `Chủ shop (Admin)` toàn quyền mọi chi nhánh + tạo/sửa định mức; `Vận hành chi nhánh (Bếp & Kho)` đúng 1 chi nhánh được nhập kho, kiểm kê, xem tồn, áp định mức khi nấu; `Kế toán` đúng 1 chi nhánh chỉ xem/đối soát; `Sale & CSKH`, `Giao hàng` chặn `403 AUTH-002`.
5. **`5A` — Sửa định mức theo thời gian:** Sửa trực tiếp định mức đang dùng; mẻ đã lưu giữ snapshot qua `production_batch_ingredients`; mẻ mới áp định mức mới.
6. **`6A` — Mẻ khác chuẩn 63 hũ:** Tự nhân tỷ lệ `số hộp thực tế / standard_output_quantity` cho mọi nguyên liệu; hiển thị bảng lượng đề xuất cho phép sửa trước khi lưu.
7. **`7A` — Tồn nguyên liệu không đủ:** Chặn lưu mẻ, báo thiếu từng nguyên liệu (kèm tồn khả dụng), không trừ kho, không tạo lô thành phẩm.
8. **`8A` — Lô/hạn dùng & kiểm kê:** Lưu lô theo phiếu nhập để tính giá FIFO nhưng **không quản lý hạn sử dụng nguyên liệu**; tồn hiển thị theo `(chi nhánh, nguyên liệu)`; cho phép kiểm kê điều chỉnh có lý do.

**Định lượng mẫu định mức 63 hũ Sài Gòn:** 63 hũ đựng, 2 hộp sữa tươi, 2 hộp sữa đặc, 0,5 kg nếp cẩm, **0,8 kg đường**, **0,02 kg muối** `{vd: 0.8}` / `{vd: 0.02}`.

**Quy tắc `UC-04` khi dùng `INGREDIENT_STOCK`:** Mẻ lấy nguyên liệu từ kho **không kiểm số dư quỹ `E4`** và không ghi `cashbook_entries`; dòng tiền nguyên liệu đã ghi một lần ở phiếu nhập `INGREDIENT_RECEIPT` (`UC-31`). Giá vốn mẻ = tổng thành tiền các lô nguyên liệu xuất FIFO, đưa vào `UC-32` qua `production_batches.ingredient_cost_vnd` (không cộng trùng dòng tiền nhập kho). Mẻ `MANUAL` giữ nguyên hành vi cũ.
