declare module "rive-react-native" {
  import type { ComponentType } from "react";

  export interface RiveDataBind {
    readonly __brand?: "RiveDataBind";
  }

  export function AutoBind(auto?: boolean): RiveDataBind;

  export interface ViewModelInstanceLike {
    readonly __brand?: "ViewModelInstance";
  }

  export interface UseRiveOptions {
    resourceName?: string;
    url?: string;
    artboardName?: string;
    stateMachineName?: string;
    dataBind?: RiveDataBind;
  }

  export interface UseRiveResult {
    riveFile: unknown;
    viewModelInstance: ViewModelInstanceLike | null;
  }

  export function useRive(options: UseRiveOptions): UseRiveResult;

  export interface ViewModelPropertyHook<T> {
    value: T | null;
    setValue: (next: T) => void;
  }

  export function useViewModelInstanceEnum(
    path: string,
    instance: ViewModelInstanceLike | null
  ): ViewModelPropertyHook<string>;

  export function useViewModelInstanceNumber(
    path: string,
    instance: ViewModelInstanceLike | null
  ): ViewModelPropertyHook<number>;

  export function useViewModelInstanceBoolean(
    path: string,
    instance: ViewModelInstanceLike | null
  ): ViewModelPropertyHook<boolean>;

  export function useViewModelInstanceColor(
    path: string,
    instance: ViewModelInstanceLike | null
  ): ViewModelPropertyHook<number>;

  export interface RiveProps {
    resourceName?: string;
    url?: string;
    artboardName?: string;
    stateMachineName?: string;
    style?: Record<string, unknown>;
    accessibilityLabel?: string;
    autoplay?: boolean;
  }

  const Rive: ComponentType<RiveProps>;
  export default Rive;
}
