/**
 * A finger's number that is never below zero. iPhones number their fingers below zero too (seen on a real phone, Dec 23 2026), and code that
 * keeps -1 for "no finger" then throws every touch away. Two fingers never get the same number.
 */
export const fingerId=(id:number)=>id<0?2**33-id:id;
