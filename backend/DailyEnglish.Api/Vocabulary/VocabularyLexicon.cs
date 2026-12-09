namespace DailyEnglish.Api.Vocabulary;

internal sealed record VocabularyEntry(string Lemma, string Meaning, string Phonetic, string? Definition,
    string? PartOfSpeech, string? Example, string? PronunciationUrl = null);

internal static class VocabularyLexicon
{
    private static readonly (VocabularyEntry Entry, string[] Variants)[] Terms =
    [
        (new("register", "đăng ký", "/ˈredʒɪstər/", "To enter your name on an official list.", "verb", "Visitors must register at the desk."), ["registers", "registered", "registering"]),
        (new("revised", "đã được chỉnh sửa", "/rɪˈvaɪzd/", "Changed after a review.", "adjective", "The team approved the revised schedule."), []),
        (new("coordinator", "điều phối viên", "/koʊˈɔːrdɪneɪtər/", "A person who organizes people or activities.", "noun", "The coordinator sent out the schedule."), ["coordinators"]),
        (new("refund", "khoản tiền hoàn lại", "/ˈriːfʌnd/", "Money returned to a customer.", "noun", "She requested a refund."), ["refunds"]),
        (new("deposit", "tiền đặt cọc", "/dɪˈpɑːzɪt/", "Money paid in advance to reserve something.", "noun", "Please pay a deposit to hold your reservation."), ["deposits"]),
        (new("apron", "tạp dề", "/ˈeɪprən/", "A garment worn over clothes to protect them.", "noun", "Bring an apron to the workshop."), ["aprons"]),
        (new("canopy", "tán cây", "/ˈkænəpi/", "The upper layer formed by the branches and leaves of trees.", "noun", "The canopy shaded the pavement."), ["canopies"]),
        (new("cardboard", "bìa cứng", "/ˈkɑːrdbɔːrd/", "Thick, stiff paper used for packaging.", "noun", "We packed the samples in cardboard boxes."), []),
        (new("ceramics", "đồ gốm, nghề làm gốm", "/səˈræmɪks/", "Objects made from fired clay or the craft of making them.", "noun", "She signed up for a ceramics class."), []),
        (new("confirmation", "sự xác nhận, giấy xác nhận", "/ˌkɑːnfərˈmeɪʃən/", "A message or document that proves an arrangement is agreed.", "noun", "Keep your order confirmation."), ["confirmations"]),
        (new("dispatch", "bộ phận điều phối giao hàng", "/dɪˈspætʃ/", "The work of organizing and sending deliveries.", "noun", "Call dispatch before you leave."), []),
        (new("dock", "bến bốc dỡ hàng", "/dɑːk/", "A place where goods are loaded or unloaded.", "noun", "The truck backed up to the loading dock."), ["docks"]),
        (new("driver", "tài xế", "/ˈdraɪvər/", "A person who drives a vehicle.", "noun", "The driver waited outside the warehouse."), ["drivers"]),
        (new("entrance", "lối vào", "/ˈentrəns/", "A place where people enter a building or area.", "noun", "Use the north entrance."), ["entrances"]),
        (new("gardener", "người làm vườn", "/ˈɡɑːrdənər/", "A person who takes care of a garden.", "noun", "The gardener planted the seeds in spring."), ["gardeners"]),
        (new("interim", "tạm thời", "/ˈɪntərɪm/", "Existing for a short time until something permanent is ready.", "adjective", "The team proposed an interim solution."), []),
        (new("inventory", "danh mục hàng tồn hoặc tài sản", "/ˈɪnvəntɔːri/", "A list of goods or assets held by an organization.", "noun", "The store updates its inventory every week."), ["inventories"]),
        (new("pedestrian", "người đi bộ", "/pəˈdestriən/", "A person travelling on foot.", "noun", "The new crossing makes the road safer for pedestrians."), ["pedestrians"]),
        (new("pickup", "việc đến nhận hàng", "/ˈpɪkʌp/", "The act of collecting an item from a specified place.", "noun", "Your order is ready for pickup."), ["pickups"]),
        (new("radiation", "bức xạ", "/ˌreɪdiˈeɪʃən/", "Energy that moves through space as waves or particles.", "noun", "The sensors measured solar radiation."), []),
        (new("registration", "việc ghi danh", "/ˌredʒɪˈstreɪʃən/", "The act of signing up for an event or service.", "noun", "Registration opens on Monday."), ["registrations"]),
        (new("reservation", "việc đặt chỗ", "/ˌrezərˈveɪʃən/", "An arrangement to have a place or service held for you.", "noun", "I have a reservation for two."), ["reservations"]),
        (new("seed", "hạt giống", "/siːd/", "The part of a plant from which a new plant can grow.", "noun", "The volunteers collected seeds from the garden."), ["seeds"]),
        (new("stack", "xếp chồng", "/stæk/", "To put objects on top of one another.", "verb", "Please stack the boxes by the door."), ["stacks", "stacked", "stacking"]),
        (new("supplier", "nhà cung cấp", "/səˈplaɪər/", "A person or company that provides goods or services.", "noun", "The department chose a new supplier."), ["suppliers"]),
        (new("surname", "họ", "/ˈsɜːrneɪm/", "The part of a name shared by members of a family.", "noun", "Write your surname on the form."), ["surnames"]),
        (new("variety", "giống hoặc chủng loại", "/vəˈraɪəti/", "A particular type of a plant or other thing.", "noun", "This variety of tomato grows well in shade."), ["varieties"]),
        (new("warehouse", "nhà kho", "/ˈwerhaʊs/", "A building used to store goods.", "noun", "The shipment arrived at the warehouse."), ["warehouses"]),
        (new("workshop", "buổi học thực hành", "/ˈwɜːrkʃɑːp/", "A class in which people learn by doing an activity.", "noun", "The workshop starts at ten."), ["workshops"]),
    ];

    public static IEnumerable<VocabularyEntry> Entries => Terms.Select(term => term.Entry);
    public static readonly IReadOnlyDictionary<string, string> LemmasByForm = Terms
        .SelectMany(term => term.Variants.Prepend(term.Entry.Lemma).Select(form => (form, term.Entry.Lemma)))
        .ToDictionary(term => term.form, term => term.Lemma, StringComparer.OrdinalIgnoreCase);
}
