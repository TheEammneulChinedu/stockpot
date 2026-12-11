#!/usr/bin/env bash
# Verify a Stockpot pot (and optionally the factory) on Basescan.
#
# Usage, from the contracts folder:
#   export ETHERSCAN_API_KEY=your_key      # free key from etherscan.io (works for Base)
#   bash verify-pot.sh 0xPotAddress
#   bash verify-pot.sh factory            # verifies the PotFactory instead
#
# Pots are deployed by the factory, so Basescan can't work out their constructor
# arguments on its own. This script reads them back from the pot and passes them in.
set -euo pipefail

TARGET="${1:?Give a pot address, or the word factory}"
RPC="${BASE_RPC_URL:-https://mainnet.base.org}"
: "${ETHERSCAN_API_KEY:?Run: export ETHERSCAN_API_KEY=your_key}"
FACTORY_ADDR=0x7Dfcb2Ca510afE1766D63c2CA6EE67C6e7Be1313

if [ "$TARGET" = "factory" ]; then
  # The factory was deployed by an account, so Basescan could look up its settings itself, but that
  # lookup needs a paid Etherscan plan on Base. So read the three constructor settings from the
  # factory and pass them in. The third is the owner it was deployed with (override with OWNER_AT_DEPLOY).
  USDC_ADDR=$(cast call "$FACTORY_ADDR" "usdc()(address)" --rpc-url "$RPC" | awk '{print $1}')
  SPM_ADDR=$(cast call "$FACTORY_ADDR" "spendPermissionManager()(address)" --rpc-url "$RPC" | awk '{print $1}')
  OWNER_ADDR="${OWNER_AT_DEPLOY:-$(cast call "$FACTORY_ADDR" "owner()(address)" --rpc-url "$RPC" | awk '{print $1}')}"
  echo "Factory:                  $FACTORY_ADDR"
  echo "USDC:                     $USDC_ADDR"
  echo "Spend permission manager: $SPM_ADDR"
  echo "Owner at deploy:          $OWNER_ADDR"
  ARGS=$(cast abi-encode "constructor(address,address,address)" "$USDC_ADDR" "$SPM_ADDR" "$OWNER_ADDR")
  forge verify-contract "$FACTORY_ADDR" src/PotFactory.sol:PotFactory \
    --chain base --constructor-args "$ARGS" \
    --etherscan-api-key "$ETHERSCAN_API_KEY" --watch
  exit 0
fi

POT="$TARGET"
read_uint() { cast call "$POT" "$1(uint256)" --rpc-url "$RPC" | awk '{print $1}'; }

FACTORY=$(cast call "$POT" "factory()(address)" --rpc-url "$RPC" | awk '{print $1}')
CAPTAIN=$(cast call "$POT" "captain()(address)" --rpc-url "$RPC" | awk '{print $1}')
STOCK=$(cast call "$POT" "stock()(address)" --rpc-url "$RPC" | awk '{print $1}')
NAME=$(cast call "$POT" "name()(string)" --rpc-url "$RPC" | sed -e 's/^"//' -e 's/"$//')
CONTRIBUTION=$(read_uint "contribution()")
MAX_MEMBERS=$(read_uint "maxMembers()")
INTERVAL=$(read_uint "interval()")

echo "Pot:          $POT"
echo "Factory:      $FACTORY"
echo "Captain:      $CAPTAIN"
echo "Name:         $NAME"
echo "Stock:        $STOCK"
echo "Contribution: $CONTRIBUTION"
echo "Max members:  $MAX_MEMBERS"
echo "Interval:     $INTERVAL"

ARGS=$(cast abi-encode "constructor(address,address,string,address,uint256,uint256,uint256)" \
  "$FACTORY" "$CAPTAIN" "$NAME" "$STOCK" "$CONTRIBUTION" "$MAX_MEMBERS" "$INTERVAL")

forge verify-contract "$POT" src/Pot.sol:Pot \
  --chain base --constructor-args "$ARGS" \
  --etherscan-api-key "$ETHERSCAN_API_KEY" --watch
