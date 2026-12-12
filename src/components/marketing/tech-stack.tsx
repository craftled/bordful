import { HOME_TECH_STACK } from "./home-content";
import { MarketingImage } from "./marketing-image";

const stack = HOME_TECH_STACK.items;

export function TechStack() {
  return (
    <section aria-labelledby="marketing-stack-heading">
      <h2
        className="text-muted-foreground px-6 text-center text-xs leading-5 text-balance"
        id="marketing-stack-heading"
      >
        {HOME_TECH_STACK.heading}
      </h2>
      <ul className="grid grid-cols-2 items-center justify-items-start gap-y-5 px-10 py-4 sm:grid-cols-4 sm:justify-items-center lg:flex lg:justify-between">
        {stack.map((item) => (
          <li
            className="flex items-center gap-2 text-[13px] font-medium tracking-tight md:text-sm dark:opacity-80"
            key={item.name}
          >
            <MarketingImage
              alt=""
              className="marketing-mono size-4 md:size-[18px]"
              height={18}
              src={item.src}
              width={18}
            />
            {item.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
