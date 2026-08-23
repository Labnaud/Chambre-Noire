/**
 * Marks a bean as decaffeinated wherever its name is shown, so the fact travels
 * with the bean instead of living in a parenthetical someone has to remember to
 * type. Inline rather than flex-positioned: it follows the name in normal text
 * flow and wraps with it when the name is long.
 */
export default function DecafBadge() {
    return <span className="decaf-badge" title="Decaffeinated">Decaf</span>;
}
