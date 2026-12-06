import { getMemberCategory } from './adminHelpers';

/**
 * Displays a compact category badge ('Renewal' vs 'New Member') for a member.
 */
export default function MemberCategoryBadge({ member, compact = false }) {
  const category = getMemberCategory(member);
  const isNew = category === 'New Member';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-bold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${
        isNew
          ? 'bg-teal-100 text-teal-800 border-teal-200'
          : 'bg-indigo-50 text-indigo-700 border-indigo-200'
      }`}
    >
      {category}
    </span>
  );
}
