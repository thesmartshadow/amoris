<?php

namespace App\Http\Controllers\Account;

use App\Actions\Account\DeleteAddress;
use App\Actions\Account\KeepAddress;
use App\Actions\Account\MakeDefaultAddress;
use App\Actions\Account\SaveAddress;
use App\Domain\Account\AccountView;
use App\Http\Controllers\Controller;
use App\Models\Address;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The customer's saved addresses. Every lookup is scoped to the signed-in customer: another
 * customer's address id answers 404 (it does not exist for you), and the policy is checked too.
 */
class AddressController extends Controller
{
    use AccountPages;

    public function index(Request $request, AccountView $view): Response
    {
        $user = $this->customer($request);
        $locale = app()->getLocale();

        return Inertia::render('store/account/addresses', [
            'addresses' => $user->addresses()->with('governorate')->orderByDesc('is_default')->latest('id')->get()
                ->map(fn (Address $address) => $view->address($address, $locale))->all(),
            'max' => SaveAddress::MAX_ADDRESSES,
            'status' => $request->session()->get('status'),
        ]);
    }

    public function create(Request $request, AccountView $view): Response
    {
        $user = $this->customer($request);

        return Inertia::render('store/account/address-form', [
            'address' => null,
            'governorates' => $view->governorates(app()->getLocale()),
            'suggested' => ['recipient_name' => $user->name, 'phone' => $user->phone],
            'first' => ! $user->addresses()->exists(),
        ]);
    }

    public function edit(Request $request, AccountView $view, int $address): Response
    {
        $model = $this->own($this->customer($request), $address, 'update');

        return Inertia::render('store/account/address-form', [
            'address' => $view->address($model, app()->getLocale()),
            'governorates' => $view->governorates(app()->getLocale(), include: $model->governorate_id),
            'suggested' => null,
            'first' => false,
        ]);
    }

    public function store(Request $request, SaveAddress $save): RedirectResponse
    {
        $save($this->customer($request), $this->input($request));

        return redirect()->route('store.account.addresses')->with('status', __('store.account.addresses.saved'));
    }

    public function update(Request $request, SaveAddress $save, int $address): RedirectResponse
    {
        $user = $this->customer($request);
        $save($user, $this->input($request), $this->own($user, $address, 'update'));

        return redirect()->route('store.account.addresses')->with('status', __('store.account.addresses.saved'));
    }

    public function destroy(Request $request, DeleteAddress $delete, int $address): RedirectResponse
    {
        $user = $this->customer($request);
        $delete($user, $this->own($user, $address, 'delete'));

        return redirect()->route('store.account.addresses')->with('status', __('store.account.addresses.deleted'));
    }

    public function makeDefault(Request $request, MakeDefaultAddress $makeDefault, int $address): RedirectResponse
    {
        $user = $this->customer($request);
        $makeDefault($user, $this->own($user, $address, 'update'));

        return back()->with('status', __('store.account.addresses.default_set'));
    }

    public function keep(Request $request, KeepAddress $keep, int $address): RedirectResponse
    {
        $user = $this->customer($request);
        $keep($user, $this->own($user, $address, 'update'));

        return back()->with('status', __('store.account.addresses.kept'));
    }

    private function own(User $user, int $id, string $ability): Address
    {
        $address = $user->addresses()->with('governorate')->find($id) ?? abort(404);
        Gate::forUser($user)->authorize($ability, $address);

        return $address;
    }

    /**
     * @return array<string, mixed>
     */
    private function input(Request $request): array
    {
        return [
            ...$request->only(['label', 'recipient_name', 'phone', 'governorate_id', 'area', 'address_line', 'notes']),
            'is_default' => $request->boolean('is_default'),
        ];
    }
}
